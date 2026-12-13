import { connectDB } from "../db";
import { Thread, Message, Label, User, type ThreadDoc } from "../models";
import { badRequest, conflict, notFound } from "../errors";
import { serializeThread, serializeMessage } from "../serialize";
import { encodeCursor, decodeCursor, escapeRegex, clampLimit } from "../pagination";
import { publish } from "../events";
import type { SessionUser } from "../auth";

export type FolderView = "inbox" | "starred" | "snoozed" | "sent" | "drafts" | "trash" | "spam" | "all" | "outbox";

function snippetOf(body: string): string {
  return body.replace(/\s+/g, " ").trim().slice(0, 160);
}

export function normalizeSubject(s: string): string {
  return s.replace(/^(re|fwd|fw):\s*/i, "").trim().toLowerCase();
}

export interface ParsedSearch {
  text?: string;
  from?: string;
  subject?: string;
  isUnread?: boolean;
  isStarred?: boolean;
  inFolder?: string;
}

export function parseSearch(q: string): ParsedSearch {
  const out: ParsedSearch = {};
  const rest: string[] = [];
  for (const token of q.split(/\s+/).filter(Boolean)) {
    const m = token.match(/^(from|subject|in|is):(.+)$/i);
    if (!m) {
      rest.push(token);
      continue;
    }
    const key = m[1].toLowerCase();
    const val = m[2];
    if (key === "from") out.from = val;
    else if (key === "subject") out.subject = val;
    else if (key === "in") out.inFolder = val.toLowerCase();
    else if (key === "is") {
      if (val.toLowerCase() === "unread") out.isUnread = true;
      else if (val.toLowerCase() === "starred") out.isStarred = true;
      else rest.push(token);
    }
  }
  if (rest.length) out.text = rest.join(" ");
  return out;
}

async function loadOwnedThread(userId: string, threadId: string): Promise<ThreadDoc & { _id: unknown }> {
  await connectDB();
  const t = await Thread.findOne({ _id: threadId, ownerId: userId }).lean();
  if (!t) throw notFound("Thread not found");
  return t as never;
}

export async function listThreads(
  user: SessionUser,
  opts: { folder: FolderView; labelId?: string; q?: string; limit: number; cursor?: string }
) {
  await connectDB();
  const now = new Date();
  const filter: Record<string, unknown> = { ownerId: user.id };

  // Unsnooze: threads whose snooze expired return to inbox visibility.
  await Thread.updateMany(
    { ownerId: user.id, snoozedUntil: { $ne: null, $lte: now }, folder: "inbox" },
    { $set: { snoozedUntil: null } }
  );

  const parsed = opts.q ? parseSearch(opts.q) : {};
  const folder = (parsed.inFolder as FolderView | undefined) ?? opts.folder;

  if (folder === "inbox") {
    filter.folder = "inbox";
    filter.$or = [{ snoozedUntil: null }, { snoozedUntil: { $exists: false } }];
  } else if (folder === "starred") {
    filter.isStarred = true;
    filter.folder = { $nin: ["trash", "spam"] };
  } else if (folder === "snoozed") {
    filter.snoozedUntil = { $ne: null };
    filter.folder = "inbox";
  } else if (folder === "all") {
    filter.folder = { $nin: ["trash", "spam", "drafts"] };
  } else {
    filter.folder = folder;
  }

  if (opts.labelId) filter.labelIds = opts.labelId;
  if (parsed.isUnread) filter.isRead = false;
  if (parsed.isStarred) filter.isStarred = true;
  if (parsed.from) filter.lastFromEmail = new RegExp(escapeRegex(parsed.from.toLowerCase()), "i");
  if (parsed.subject) filter.subject = new RegExp(escapeRegex(parsed.subject), "i");

  const cursor = decodeCursor(opts.cursor);
  if (cursor) {
    const curDate = new Date(cursor.lastAt);
    filter.$and = [
      {
        $or: [
          { lastMessageAt: { $lt: curDate } },
          { lastMessageAt: curDate, _id: { $lt: cursor.id } },
        ],
      },
    ];
  }

  const limit = clampLimit(String(opts.limit));
  let docs = await Thread.find(filter).sort({ lastMessageAt: -1, _id: -1 }).limit(limit + 1).lean();

  if (parsed.text) {
    const rx = new RegExp(escapeRegex(parsed.text.slice(0, 100)), "i");
    const ids = docs.map((d) => d._id);
    const msgHits = await Message.find({ threadId: { $in: ids }, ownerId: user.id })
      .select("threadId subject body fromEmail")
      .lean();
    const hitIds = new Set<string>();
    for (const m of msgHits) {
      if (rx.test(m.subject) || rx.test(m.body) || rx.test(m.fromEmail) || rx.test(m.fromName)) {
        hitIds.add(String(m.threadId));
      }
    }
    docs = docs.filter((d) => hitIds.has(String(d._id)) || rx.test(d.subject) || rx.test(d.snippet));
  }

  const hasMore = docs.length > limit;
  const page = hasMore ? docs.slice(0, limit) : docs;
  const last = page[page.length - 1];
  const nextCursor = hasMore && last ? encodeCursor({ lastAt: new Date(last.lastMessageAt).toISOString(), id: String(last._id) }) : null;

  // Batched label hydration (single $in query, no populate).
  const labelIdSet = new Set<string>();
  for (const t of page) for (const lid of t.labelIds ?? []) labelIdSet.add(String(lid));
  const labels = labelIdSet.size
    ? await Label.find({ _id: { $in: [...labelIdSet] }, ownerId: user.id }).select("name color").lean()
    : [];
  const labelMap = new Map(labels.map((l) => [String(l._id), { id: String(l._id), name: l.name, color: l.color }]));

  return {
    threads: page.map((t) => ({
      ...serializeThread(t as never),
      labels: (t.labelIds ?? []).map((lid) => labelMap.get(String(lid))).filter(Boolean),
    })),
    nextCursor,
  };
}

export async function getThread(user: SessionUser, threadId: string) {
  const t = await loadOwnedThread(user.id, threadId);
  const messages = await Message.find({ threadId, ownerId: user.id }).sort({ createdAt: 1, _id: 1 }).lean();
  if (!t.isRead && t.folder === "inbox") {
    await Thread.updateOne({ _id: threadId }, { $set: { isRead: true } });
    t.isRead = true;
  }
  const labelIds = (t.labelIds ?? []).map(String);
  const labels = labelIds.length
    ? await Label.find({ _id: { $in: labelIds }, ownerId: user.id }).select("name color").lean()
    : [];
  return {
    thread: { ...serializeThread(t), labels: labels.map((l) => ({ id: String(l._id), name: l.name, color: l.color })) },
    messages: messages.map((m) => serializeMessage(m as never)),
  };
}

export async function patchThread(
  user: SessionUser,
  threadId: string,
  patch: {
    read?: boolean;
    starred?: boolean;
    muted?: boolean;
    folder?: string;
    snoozedUntil?: string | null;
    labelIds?: string[];
  }
) {
  const t = await loadOwnedThread(user.id, threadId);
  const set: Record<string, unknown> = {};

  if (patch.labelIds !== undefined) {
    if (patch.labelIds.length) {
      const found = await Label.countDocuments({ _id: { $in: patch.labelIds }, ownerId: user.id });
      if (found !== patch.labelIds.length) throw badRequest("Unknown label id");
    }
    set.labelIds = patch.labelIds;
  }
  if (patch.read !== undefined) set.isRead = patch.read;
  if (patch.starred !== undefined) set.isStarred = patch.starred;
  if (patch.muted !== undefined) set.isMuted = patch.muted;
  if (patch.snoozedUntil !== undefined) {
    set.snoozedUntil = patch.snoozedUntil ? new Date(patch.snoozedUntil) : null;
  }
  if (patch.folder !== undefined) {
    if (patch.folder === "trash" && t.folder !== "trash") set.prevFolder = t.folder;
    if (patch.folder !== "trash" && t.folder === "trash" && patch.folder === "inbox") {
      // restore handled by caller passing explicit folder
    }
    set.folder = patch.folder;
    if (patch.folder !== "inbox") set.snoozedUntil = null;
  }

  const updated = await Thread.findOneAndUpdate({ _id: threadId, ownerId: user.id }, { $set: set }, { new: true }).lean();
  if (!updated) throw notFound("Thread not found");
  publish({ type: "thread.updated", entity: "thread", entityId: threadId });
  return serializeThread(updated as never);
}

export async function deleteThreadForever(user: SessionUser, threadId: string) {
  const t = await loadOwnedThread(user.id, threadId);
  if (t.folder !== "trash") throw conflict("Only threads in Trash can be deleted forever");
  await Message.deleteMany({ threadId, ownerId: user.id });
  await Thread.deleteOne({ _id: threadId, ownerId: user.id });
  publish({ type: "thread.deleted", entity: "thread", entityId: threadId });
  return { id: threadId, deleted: true };
}

export async function bulkAction(
  user: SessionUser,
  ids: string[],
  action: string
) {
  await connectDB();
  const results: { id: string; ok: boolean; error?: string }[] = [];
  for (const id of ids) {
    try {
      if (action === "deleteForever") {
        await deleteThreadForever(user, id);
      } else {
        const patch: Record<string, unknown> = {};
        switch (action) {
          case "archive": patch.folder = "all"; break;
          case "trash": patch.folder = "trash"; break;
          case "restore": patch.folder = "inbox"; break;
          case "read": patch.read = true; break;
          case "unread": patch.read = false; break;
          case "star": patch.starred = true; break;
          case "unstar": patch.starred = false; break;
          case "spam": patch.folder = "spam"; break;
        }
        await patchThread(user, id, patch as never);
      }
      results.push({ id, ok: true });
    } catch (e) {
      results.push({ id, ok: false, error: e instanceof Error ? e.message : "failed" });
    }
  }
  publish({ type: "thread.bulk", entity: "thread", count: ids.length, action });
  return { results };
}

export async function getCounts(user: SessionUser) {
  await connectDB();
  const now = new Date();
  const base = { ownerId: user.id };
  const [inboxUnread, starred, snoozed, sent, drafts, trash, spam, outbox] = await Promise.all([
    Thread.countDocuments({ ...base, folder: "inbox", isRead: false, $or: [{ snoozedUntil: null }, { snoozedUntil: { $gt: now } }] }),
    Thread.countDocuments({ ...base, isStarred: true, folder: { $nin: ["trash", "spam"] } }),
    Thread.countDocuments({ ...base, folder: "inbox", snoozedUntil: { $ne: null, $gt: now } }),
    Thread.countDocuments({ ...base, folder: "sent" }),
    Thread.countDocuments({ ...base, folder: "drafts" }),
    Thread.countDocuments({ ...base, folder: "trash" }),
    Thread.countDocuments({ ...base, folder: "spam" }),
    Thread.countDocuments({ ...base, folder: "outbox" }),
  ]);
  const labels = await Label.find({ ownerId: user.id }).sort({ name: 1 }).lean();
  const labelCounts = await Promise.all(
    labels.map(async (l) => ({
      id: String(l._id),
      name: l.name,
      color: l.color,
      count: await Thread.countDocuments({ ...base, labelIds: l._id, folder: { $nin: ["trash", "spam"] } }),
    }))
  );
  return { inboxUnread, starred, snoozed, sent, drafts, trash, spam, outbox, labels: labelCounts };
}

export { snippetOf };

export async function findLocalUsers(emails: string[]) {
  await connectDB();
  if (!emails.length) return new Map<string, { id: string; email: string; name: string }>();
  const users = await User.find({ email: { $in: emails.map((e) => e.toLowerCase()) } }).select("email name").lean();
  return new Map(users.map((u) => [u.email.toLowerCase(), { id: String(u._id), email: u.email, name: u.name }]));
}
