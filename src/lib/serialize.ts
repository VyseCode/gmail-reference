import type { UserDoc, ThreadDoc, MessageDoc, LabelDoc, FilterDoc } from "./models";

export function publicUser(u: UserDoc & { _id: unknown }) {
  return {
    id: String(u._id),
    email: u.email,
    name: u.name,
    avatarColor: u.avatarColor,
    density: u.density,
    vacationEnabled: u.vacationEnabled,
    vacationSubject: u.vacationSubject,
    vacationMessage: u.vacationMessage,
    createdAt: u.createdAt instanceof Date ? u.createdAt.toISOString() : String(u.createdAt),
  };
}

export function serializeLabel(l: LabelDoc & { _id: unknown }) {
  return { id: String(l._id), name: l.name, color: l.color };
}

export function serializeThread(t: ThreadDoc & { _id: unknown }) {
  return {
    id: String(t._id),
    subject: t.subject,
    participants: t.participants,
    folder: t.folder,
    isRead: t.isRead,
    isStarred: t.isStarred,
    isMuted: t.isMuted,
    snoozedUntil: t.snoozedUntil ? new Date(t.snoozedUntil).toISOString() : null,
    labelIds: (t.labelIds ?? []).map(String),
    lastMessageAt: t.lastMessageAt instanceof Date ? t.lastMessageAt.toISOString() : String(t.lastMessageAt),
    lastFromName: t.lastFromName,
    lastFromEmail: t.lastFromEmail,
    snippet: t.snippet,
    messageCount: t.messageCount,
  };
}

export function serializeFilter(f: FilterDoc & { _id: unknown }) {
  const c = f.criteria ?? ({} as FilterDoc["criteria"]);
  const a = f.actions ?? ({} as FilterDoc["actions"]);
  return {
    id: String(f._id),
    criteria: {
      from: c.from ?? "",
      to: c.to ?? "",
      subject: c.subject ?? "",
      hasWords: c.hasWords ?? "",
      hasAttachment: Boolean(c.hasAttachment),
    },
    actions: {
      skipInbox: Boolean(a.skipInbox),
      applyLabelIds: (a.applyLabelIds ?? []).map(String),
      star: Boolean(a.star),
      markRead: Boolean(a.markRead),
      mute: Boolean(a.mute),
      moveToSpam: Boolean(a.moveToSpam),
      neverSpam: Boolean(a.neverSpam),
    },
    enabled: Boolean(f.enabled),
    createdAt: f.createdAt instanceof Date ? f.createdAt.toISOString() : String(f.createdAt),
    updatedAt: f.updatedAt instanceof Date ? f.updatedAt.toISOString() : String(f.updatedAt),
  };
}

export function serializeMessage(m: MessageDoc & { _id: unknown }) {
  return {
    id: String(m._id),
    threadId: String(m.threadId),
    fromEmail: m.fromEmail,
    fromName: m.fromName,
    toEmails: m.toEmails,
    ccEmails: m.ccEmails,
    bccEmails: m.bccEmails,
    subject: m.subject,
    body: m.body,
    kind: m.kind,
    attachments: m.attachments ?? [],
    createdAt: m.createdAt instanceof Date ? m.createdAt.toISOString() : String(m.createdAt),
  };
}
