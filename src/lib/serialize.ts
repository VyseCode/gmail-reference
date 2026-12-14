import type { UserDoc, ThreadDoc, MessageDoc, LabelDoc } from "./models";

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
    signatures: (u.signatures ?? []).map((s) => ({ id: s.id, name: s.name, body: s.body })),
    defaultSignatureId: u.defaultSignatureId ?? null,
    defaultReplySignatureId: u.defaultReplySignatureId ?? null,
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
