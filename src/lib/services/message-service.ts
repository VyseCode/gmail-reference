import { connectDB } from "../db";
import { Thread, Message, User } from "../models";
import { badRequest, notFound } from "../errors";
import { serializeMessage } from "../serialize";
import { publish } from "../events";
import { mailAdapter } from "./mail-adapter";
import { evaluateFiltersForMail } from "./filter-service";
import { snippetOf, findLocalUsers } from "./thread-service";
import type { SessionUser } from "../auth";

interface ComposeInput {
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  body: string;
  mode: "send" | "draft";
  threadId?: string;
  attachments: { filename: string; sizeBytes: number; mime: string }[];
}

async function touchThread(threadId: string, msg: { fromName: string; fromEmail: string; body: string; createdAt: Date }) {
  await Thread.updateOne(
    { _id: threadId },
    {
      $set: {
        lastMessageAt: msg.createdAt,
        lastFromName: msg.fromName,
        lastFromEmail: msg.fromEmail.toLowerCase(),
        snippet: snippetOf(msg.body),
      },
      $inc: { messageCount: 1 },
    }
  );
}

export async function createMessage(user: SessionUser, input: ComposeInput) {
  await connectDB();
  const me = await User.findById(user.id).select("email name").lean();
  if (!me) throw notFound("User not found");
  const fromEmail = me.email.toLowerCase();
  const fromName = me.name;
  const now = new Date();

  let threadId: string;
  let threadSubject = input.subject;

  if (input.threadId) {
    const existing = await Thread.findOne({ _id: input.threadId, ownerId: user.id }).lean();
    if (!existing) throw notFound("Thread not found");
    threadId = String(existing._id);
    threadSubject = existing.subject || input.subject;
  } else {
    const participants = [...new Set([fromEmail, ...input.to, ...input.cc].map((e) => e.toLowerCase()))];
    const created = await Thread.create({
      ownerId: user.id,
      subject: input.subject,
      participants,
      folder: input.mode === "draft" ? "drafts" : "sent",
      isRead: true,
      lastMessageAt: now,
      lastFromName: fromName,
      lastFromEmail: fromEmail,
      snippet: snippetOf(input.body),
      messageCount: 0,
    });
    threadId = String(created._id);
  }

  if (input.mode === "draft") {
    const draft = await Message.create({
      threadId,
      ownerId: user.id,
      fromEmail,
      fromName,
      toEmails: input.to,
      ccEmails: input.cc,
      bccEmails: input.bcc,
      subject: threadSubject,
      body: input.body,
      kind: "draft",
      attachments: input.attachments,
    });
    await Thread.updateOne(
      { _id: threadId },
      { $set: { folder: "drafts", subject: threadSubject, lastMessageAt: now, snippet: snippetOf(input.body), lastFromName: fromName, lastFromEmail: fromEmail }, $inc: { messageCount: 1 } }
    );
    publish({ type: "message.draftSaved", entity: "message", entityId: String(draft._id) });
    return { message: serializeMessage(draft.toObject() as never), threadId, delivery: null as null | { deliveredLocally: string[]; simulatedExternal: string[] } };
  }

  // Send path: simulated delivery via adapter (no real email).
  const allRecipients = [...input.to, ...input.cc, ...input.bcc];
  const localMap = await findLocalUsers(allRecipients);
  const localEmails = new Set(localMap.keys());
  const delivery = mailAdapter.deliver(
    { fromEmail, fromName, to: input.to, cc: input.cc, bcc: input.bcc, subject: threadSubject, body: input.body },
    localEmails
  );

  const sentMsg = await Message.create({
    threadId,
    ownerId: user.id,
    fromEmail,
    fromName,
    toEmails: input.to,
    ccEmails: input.cc,
    bccEmails: input.bcc,
    subject: threadSubject,
    body: input.body,
    kind: "sent",
    attachments: input.attachments,
  });
  await Thread.updateOne(
    { _id: threadId },
    { $set: { folder: "sent", subject: threadSubject, isRead: true }, $inc: { messageCount: 1 } }
  );
  await touchThread(threadId, { fromName, fromEmail, body: input.body, createdAt: now });

  // Deliver copies to local recipients' inboxes.
  for (const email of delivery.deliveredLocally) {
    const recipient = localMap.get(email.toLowerCase());
    if (!recipient || recipient.id === user.id) continue;
    // Filters engine: evaluate the recipient's filters on simulated delivery,
    // before the recipient thread is created (creation order, deterministic).
    const filtered = await evaluateFiltersForMail(
      recipient.id,
      {
        fromEmail,
        toEmails: input.to,
        ccEmails: input.cc,
        subject: threadSubject,
        body: input.body,
        hasAttachment: input.attachments.length > 0,
      },
      { folder: "inbox", isRead: false, isStarred: false, isMuted: false, labelIds: [] }
    );
    const rThread = await Thread.create({
      ownerId: recipient.id,
      subject: threadSubject,
      participants: [...new Set([fromEmail, ...allRecipients].map((e) => e.toLowerCase()))],
      folder: filtered.folder as "inbox" | "spam" | "all",
      isRead: filtered.isRead,
      isStarred: filtered.isStarred,
      isMuted: filtered.isMuted,
      labelIds: filtered.labelIds,
      lastMessageAt: now,
      lastFromName: fromName,
      lastFromEmail: fromEmail,
      snippet: snippetOf(input.body),
      messageCount: 1,
    });
    await Message.create({
      threadId: rThread._id,
      ownerId: recipient.id,
      fromEmail,
      fromName,
      toEmails: input.to,
      ccEmails: input.cc,
      bccEmails: [],
      subject: threadSubject,
      body: input.body,
      kind: "inbox",
      attachments: input.attachments,
    });
  }

  // External recipients: simulated Outbox record for the sender.
  if (delivery.simulatedExternal.length > 0) {
    const oThread = await Thread.create({
      ownerId: user.id,
      subject: threadSubject,
      participants: [...new Set([fromEmail, ...delivery.simulatedExternal].map((e) => e.toLowerCase()))],
      folder: "outbox",
      isRead: true,
      lastMessageAt: now,
      lastFromName: fromName,
      lastFromEmail: fromEmail,
      snippet: snippetOf(input.body),
      messageCount: 1,
    });
    await Message.create({
      threadId: oThread._id,
      ownerId: user.id,
      fromEmail,
      fromName,
      toEmails: delivery.simulatedExternal,
      ccEmails: [],
      bccEmails: [],
      subject: threadSubject,
      body: input.body,
      kind: "outbox",
      attachments: input.attachments,
    });
  }

  publish({ type: "message.sent", entity: "message", entityId: String(sentMsg._id), threadId });
  return { message: serializeMessage(sentMsg.toObject() as never), threadId, delivery };
}

export async function patchDraft(user: SessionUser, messageId: string, patch: Partial<ComposeInput>) {
  await connectDB();
  const msg = await Message.findOne({ _id: messageId, ownerId: user.id, kind: "draft" }).lean();
  if (!msg) throw notFound("Draft not found");
  const set: Record<string, unknown> = {};
  if (patch.to !== undefined) set.toEmails = patch.to;
  if (patch.cc !== undefined) set.ccEmails = patch.cc;
  if (patch.bcc !== undefined) set.bccEmails = patch.bcc;
  if (patch.subject !== undefined) set.subject = patch.subject;
  if (patch.body !== undefined) set.body = patch.body;
  if (patch.attachments !== undefined) set.attachments = patch.attachments;
  const updated = await Message.findOneAndUpdate({ _id: messageId, ownerId: user.id }, { $set: set }, { new: true }).lean();
  if (!updated) throw notFound("Draft not found");
  await Thread.updateOne(
    { _id: msg.threadId },
    { $set: { subject: updated.subject, snippet: snippetOf(updated.body), lastMessageAt: new Date() } }
  );
  return serializeMessage(updated as never);
}

export async function deleteMessage(user: SessionUser, messageId: string) {
  await connectDB();
  const msg = await Message.findOne({ _id: messageId, ownerId: user.id }).lean();
  if (!msg) throw notFound("Message not found");
  await Message.deleteOne({ _id: messageId, ownerId: user.id });
  const remaining = await Message.countDocuments({ threadId: msg.threadId, ownerId: user.id });
  if (remaining === 0) {
    await Thread.deleteOne({ _id: msg.threadId, ownerId: user.id });
  } else {
    await Thread.updateOne({ _id: msg.threadId }, { $inc: { messageCount: -1 } });
  }
  publish({ type: "message.deleted", entity: "message", entityId: messageId });
  return { id: messageId, deleted: true };
}

export async function sendDraft(user: SessionUser, messageId: string) {
  await connectDB();
  const msg = await Message.findOne({ _id: messageId, ownerId: user.id, kind: "draft" }).lean();
  if (!msg) throw notFound("Draft not found");
  const recipients = [...msg.toEmails, ...msg.ccEmails, ...msg.bccEmails];
  if (recipients.length === 0) throw badRequest("At least one recipient is required to send");
  // Delete draft message, then send fresh via createMessage on same thread.
  const threadId = String(msg.threadId);
  const payload: ComposeInput = {
    to: msg.toEmails,
    cc: msg.ccEmails,
    bcc: msg.bccEmails,
    subject: msg.subject,
    body: msg.body,
    mode: "send",
    threadId,
    attachments: (msg.attachments ?? []).map((a) => ({ filename: a.filename ?? "", sizeBytes: a.sizeBytes ?? 0, mime: a.mime ?? "application/octet-stream" })),
  };
  await Message.deleteOne({ _id: messageId });
  await Thread.updateOne({ _id: threadId }, { $inc: { messageCount: -1 } });
  return createMessage(user, payload);
}
