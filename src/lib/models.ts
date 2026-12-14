import { models, model, Schema, type InferSchemaType, type Model } from "mongoose";

const signatureSchema = new Schema(
  {
    id: { type: String, required: true, maxlength: 64 },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    body: { type: String, required: true, maxlength: 2000 },
  },
  { _id: false }
);

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    passwordHash: { type: String, required: true, select: false },
    avatarColor: { type: String, default: "#0b57d0" },
    density: { type: String, enum: ["comfortable", "compact"], default: "comfortable" },
    vacationEnabled: { type: Boolean, default: false },
    vacationSubject: { type: String, default: "", maxlength: 200 },
    vacationMessage: { type: String, default: "", maxlength: 2000 },
    signatures: { type: [signatureSchema], default: [] },
    defaultSignatureId: { type: String, default: null },
    defaultReplySignatureId: { type: String, default: null },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true }
);

const labelSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    color: { type: String, default: "#0b57d0" },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true }
);
labelSchema.index({ ownerId: 1, name: 1 }, { unique: true });

const attachmentSchema = new Schema(
  {
    filename: { type: String, maxlength: 200 },
    sizeBytes: { type: Number, default: 0 },
    mime: { type: String, default: "application/octet-stream" },
  },
  { _id: false }
);

const messageSchema = new Schema(
  {
    threadId: { type: Schema.Types.ObjectId, ref: "Thread", required: true, index: true },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    fromEmail: { type: String, required: true, lowercase: true, trim: true },
    fromName: { type: String, default: "", trim: true },
    toEmails: [{ type: String, lowercase: true, trim: true }],
    ccEmails: [{ type: String, lowercase: true, trim: true }],
    bccEmails: [{ type: String, lowercase: true, trim: true }],
    subject: { type: String, default: "", trim: true, maxlength: 300 },
    body: { type: String, default: "", maxlength: 50000 },
    kind: { type: String, enum: ["inbox", "sent", "draft", "outbox"], default: "inbox" },
    attachments: { type: [attachmentSchema], default: [] },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true }
);
messageSchema.index({ threadId: 1, createdAt: 1, _id: 1 });
messageSchema.index({ ownerId: 1, kind: 1, createdAt: -1 });

const threadSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    subject: { type: String, default: "", trim: true, maxlength: 300 },
    participants: [{ type: String, lowercase: true, trim: true }],
    folder: { type: String, enum: ["inbox", "sent", "drafts", "trash", "spam", "all", "outbox"], default: "inbox" },
    prevFolder: { type: String, enum: ["inbox", "sent", "drafts", "trash", "spam", "all", "outbox"], default: "inbox" },
    isRead: { type: Boolean, default: false },
    isStarred: { type: Boolean, default: false },
    isMuted: { type: Boolean, default: false },
    snoozedUntil: { type: Date, default: null },
    labelIds: [{ type: Schema.Types.ObjectId, ref: "Label" }],
    lastMessageAt: { type: Date, default: Date.now, index: true },
    lastFromName: { type: String, default: "" },
    lastFromEmail: { type: String, default: "", lowercase: true },
    snippet: { type: String, default: "", maxlength: 300 },
    messageCount: { type: Number, default: 0 },
    seedKey: { type: String, unique: true, sparse: true },
  },
  { timestamps: true, strict: true }
);
threadSchema.index({ ownerId: 1, folder: 1, lastMessageAt: -1, _id: -1 });
threadSchema.index({ ownerId: 1, isStarred: 1, lastMessageAt: -1 });
threadSchema.index({ ownerId: 1, labelIds: 1, lastMessageAt: -1 });
threadSchema.index({ ownerId: 1, snoozedUntil: 1 });

export type UserDoc = InferSchemaType<typeof userSchema>;
export type LabelDoc = InferSchemaType<typeof labelSchema>;
export type ThreadDoc = InferSchemaType<typeof threadSchema>;
export type MessageDoc = InferSchemaType<typeof messageSchema>;

export const User: Model<UserDoc> = (models.User as Model<UserDoc>) ?? model<UserDoc>("User", userSchema);
export const Label: Model<LabelDoc> = (models.Label as Model<LabelDoc>) ?? model<LabelDoc>("Label", labelSchema);
export const Thread: Model<ThreadDoc> = (models.Thread as Model<ThreadDoc>) ?? model<ThreadDoc>("Thread", threadSchema);
export const Message: Model<MessageDoc> = (models.Message as Model<MessageDoc>) ?? model<MessageDoc>("Message", messageSchema);
