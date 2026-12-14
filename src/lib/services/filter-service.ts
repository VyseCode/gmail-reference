import { connectDB } from "../db";
import { Filter, Label, Thread, type FilterDoc } from "../models";
import { badRequest, notFound } from "../errors";
import { serializeFilter } from "../serialize";
import { escapeRegex } from "../pagination";
import { publish } from "../events";
import type { SessionUser } from "../auth";

/**
 * Filters engine (simulated): per-user rules evaluated on simulated delivery of
 * local inbox copies. Evaluation order is deterministic — creation order
 * (createdAt asc, _id asc tiebreak). All matching is escaped substring matching
 * (no regex/scripting beyond `escapeRegex`), consistent with search safety.
 */

export interface FilterCriteria {
  from: string;
  to: string;
  subject: string;
  hasWords: string;
  hasAttachment: boolean;
}

export interface FilterActions {
  skipInbox: boolean;
  applyLabelIds: string[];
  star: boolean;
  markRead: boolean;
  mute: boolean;
  moveToSpam: boolean;
  neverSpam: boolean;
}

export interface FilterInput {
  criteria: FilterCriteria;
  actions: FilterActions;
  enabled?: boolean;
}

export interface IncomingMailShape {
  fromEmail: string;
  toEmails: string[];
  ccEmails: string[];
  subject: string;
  body: string;
  hasAttachment: boolean;
}

function contains(haystack: string, needle: string): boolean {
  if (!needle) return true;
  return new RegExp(escapeRegex(needle), "i").test(haystack);
}

/** Pure criteria match: every non-empty criterion must match (AND semantics). */
export function matchesCriteria(criteria: FilterCriteria, mail: IncomingMailShape): boolean {
  if (criteria.from && !contains(mail.fromEmail, criteria.from)) return false;
  if (criteria.to) {
    const recipients = [...mail.toEmails, ...mail.ccEmails].join(" ");
    if (!contains(recipients, criteria.to)) return false;
  }
  if (criteria.subject && !contains(mail.subject, criteria.subject)) return false;
  if (criteria.hasWords && !contains(`${mail.subject}\n${mail.body}`, criteria.hasWords)) return false;
  if (criteria.hasAttachment && !mail.hasAttachment) return false;
  return true;
}

/**
 * Pure action application onto a thread-shaped state. Returns the next state;
 * folder precedence: spam > archive(all) > inbox. `neverSpam` blocks a spam
 * move from any filter (including its own). Labels are unioned, never removed.
 */
export function applyActionsToState(
  state: { folder: string; isRead: boolean; isStarred: boolean; isMuted: boolean; labelIds: string[] },
  actions: FilterActions
): { folder: string; isRead: boolean; isStarred: boolean; isMuted: boolean; labelIds: string[] } {
  const next = { ...state, labelIds: [...state.labelIds] };
  for (const id of actions.applyLabelIds) {
    if (!next.labelIds.includes(id)) next.labelIds.push(id);
  }
  if (actions.star) next.isStarred = true;
  if (actions.markRead) next.isRead = true;
  if (actions.mute) next.isMuted = true;
  if (actions.moveToSpam && !actions.neverSpam) next.folder = "spam";
  else if (actions.skipInbox && next.folder === "inbox") next.folder = "all";
  return next;
}

async function assertLabelsOwned(userId: string, labelIds: string[]): Promise<void> {
  if (!labelIds.length) return;
  const found = await Label.countDocuments({ _id: { $in: labelIds }, ownerId: userId });
  if (found !== labelIds.length) throw badRequest("Unknown label id");
}

export async function listFilters(user: SessionUser) {
  await connectDB();
  const filters = await Filter.find({ ownerId: user.id }).sort({ createdAt: 1, _id: 1 }).lean();
  return filters.map((f) => serializeFilter(f as never));
}

export async function createFilter(user: SessionUser, input: FilterInput) {
  await connectDB();
  await assertLabelsOwned(user.id, input.actions.applyLabelIds);
  const filter = await Filter.create({
    ownerId: user.id,
    criteria: input.criteria,
    actions: input.actions,
    enabled: input.enabled ?? true,
  });
  publish({ type: "filter.created", entity: "filter", entityId: String(filter._id) });
  return serializeFilter(filter.toObject() as never);
}

async function loadOwnedFilter(userId: string, filterId: string) {
  await connectDB();
  const f = await Filter.findOne({ _id: filterId, ownerId: userId }).lean();
  if (!f) throw notFound("Filter not found");
  return f;
}

export async function patchFilter(
  user: SessionUser,
  filterId: string,
  patch: { criteria?: Partial<FilterCriteria>; actions?: Partial<FilterActions>; enabled?: boolean }
) {
  const existing = await loadOwnedFilter(user.id, filterId);
  const set: Record<string, unknown> = {};
  if (patch.criteria !== undefined) {
    set.criteria = { ...(existing.criteria ?? {}), ...patch.criteria };
  }
  if (patch.actions !== undefined) {
    const merged: FilterActions = {
      skipInbox: false,
      applyLabelIds: [],
      star: false,
      markRead: false,
      mute: false,
      moveToSpam: false,
      neverSpam: false,
      ...((existing.actions ?? {}) as unknown as Partial<FilterActions>),
      ...patch.actions,
    };
    await assertLabelsOwned(user.id, merged.applyLabelIds);
    set.actions = merged;
  }
  if (patch.enabled !== undefined) set.enabled = patch.enabled;
  const updated = await Filter.findOneAndUpdate({ _id: filterId, ownerId: user.id }, { $set: set }, { new: true }).lean();
  if (!updated) throw notFound("Filter not found");
  publish({ type: "filter.updated", entity: "filter", entityId: filterId });
  return serializeFilter(updated as never);
}

export async function deleteFilter(user: SessionUser, filterId: string) {
  await loadOwnedFilter(user.id, filterId);
  await Filter.deleteOne({ _id: filterId, ownerId: user.id });
  publish({ type: "filter.deleted", entity: "filter", entityId: filterId });
  return { id: filterId, deleted: true };
}

type FilterLean = FilterDoc & { _id: unknown };

/**
 * Evaluate the owner's enabled filters (creation order) against one incoming
 * mail shape and fold matching actions into a thread state. Pure except for
 * the filter lookup; used by simulated delivery in message-service.
 */
export async function evaluateFiltersForMail(
  ownerId: string,
  mail: IncomingMailShape,
  initial: { folder: string; isRead: boolean; isStarred: boolean; isMuted: boolean; labelIds: string[] }
): Promise<{ folder: string; isRead: boolean; isStarred: boolean; isMuted: boolean; labelIds: string[]; matchedFilterIds: string[] }> {
  await connectDB();
  const filters = (await Filter.find({ ownerId, enabled: true }).sort({ createdAt: 1, _id: 1 }).lean()) as unknown as FilterLean[];
  let state = { ...initial, labelIds: [...initial.labelIds] };
  const matchedFilterIds: string[] = [];
  for (const f of filters) {
    const criteria = f.criteria as unknown as FilterCriteria;
    if (!matchesCriteria(criteria, mail)) continue;
    matchedFilterIds.push(String(f._id));
    const actions = f.actions as unknown as FilterActions;
    state = applyActionsToState(state, {
      ...actions,
      applyLabelIds: (actions.applyLabelIds ?? []).map(String),
    });
  }
  return { ...state, matchedFilterIds };
}

/**
 * "Run on matching existing threads": apply one filter's actions to every
 * thread of the owner whose latest message matches the criteria. Bounded scan
 * (latest 500 threads by recency) — documented simulated limitation.
 */
export async function runFilterOnExisting(user: SessionUser, filterId: string) {
  const filter = await loadOwnedFilter(user.id, filterId);
  const criteria = filter.criteria as unknown as FilterCriteria;
  const actions = {
    ...(filter.actions as unknown as FilterActions),
    applyLabelIds: ((filter.actions as unknown as FilterActions).applyLabelIds ?? []).map(String),
  };
  const threads = await Thread.find({ ownerId: user.id, folder: { $nin: ["trash", "drafts"] } })
    .sort({ lastMessageAt: -1, _id: -1 })
    .limit(500)
    .lean();

  let matched = 0;
  let updated = 0;
  for (const t of threads) {
    const mail: IncomingMailShape = {
      fromEmail: t.lastFromEmail ?? "",
      toEmails: t.participants ?? [],
      ccEmails: [],
      subject: t.subject ?? "",
      body: t.snippet ?? "",
      hasAttachment: false,
    };
    // hasAttachment cannot be derived from thread summaries; skip that criterion
    // here by evaluating with a thread-level approximation (documented).
    const probe: FilterCriteria = { ...criteria, hasAttachment: false };
    if (!matchesCriteria(probe, mail)) continue;
    matched += 1;
    const next = applyActionsToState(
      {
        folder: t.folder,
        isRead: t.isRead,
        isStarred: t.isStarred,
        isMuted: t.isMuted,
        labelIds: (t.labelIds ?? []).map(String),
      },
      actions
    );
    const changed =
      next.folder !== t.folder ||
      next.isRead !== t.isRead ||
      next.isStarred !== t.isStarred ||
      next.isMuted !== t.isMuted ||
      next.labelIds.length !== (t.labelIds ?? []).length;
    if (!changed) continue;
    await Thread.updateOne(
      { _id: t._id, ownerId: user.id },
      { $set: { folder: next.folder, isRead: next.isRead, isStarred: next.isStarred, isMuted: next.isMuted, labelIds: next.labelIds } }
    );
    updated += 1;
  }
  publish({ type: "filter.run", entity: "filter", entityId: filterId, matched, updated });
  return { id: filterId, matched, updated };
}
