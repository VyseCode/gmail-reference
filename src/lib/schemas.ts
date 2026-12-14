import { z } from "zod";

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const registerSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(8).max(128),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(1).max(128),
  })
  .strict();

export const signatureSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    name: z.string().trim().min(1).max(40),
    body: z.string().max(2000),
  })
  .strict();

export const patchMeSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    avatarColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    density: z.enum(["comfortable", "compact"]).optional(),
    vacationEnabled: z.boolean().optional(),
    vacationSubject: z.string().trim().max(200).optional(),
    vacationMessage: z.string().trim().max(2000).optional(),
    signatures: z.array(signatureSchema).max(3).optional(),
    defaultSignatureId: z.string().trim().max(64).nullable().optional(),
    defaultReplySignatureId: z.string().trim().max(64).nullable().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "Empty patch" })
  .refine(
    (v) => {
      if (!v.signatures) return true;
      const ids = new Set(v.signatures.map((s) => s.id));
      if (ids.size !== v.signatures.length) return false;
      if (v.defaultSignatureId != null && !ids.has(v.defaultSignatureId)) return false;
      if (v.defaultReplySignatureId != null && !ids.has(v.defaultReplySignatureId)) return false;
      return true;
    },
    { message: "Signature defaults must reference an existing signature id (ids must be unique)" }
  );

export const createLabelSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#0b57d0"),
  })
  .strict();

export const patchLabelSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "Empty patch" });

const emailList = z.array(z.string().trim().toLowerCase().email().max(254)).max(50);

export const attachmentSchema = z
  .object({
    filename: z.string().trim().min(1).max(200),
    sizeBytes: z.number().int().min(0).max(25_000_000),
    mime: z.string().trim().max(100).default("application/octet-stream"),
  })
  .strict();

export const createMessageSchema = z
  .object({
    to: emailList.default([]),
    cc: emailList.default([]),
    bcc: emailList.default([]),
    subject: z.string().trim().max(300).default(""),
    body: z.string().max(50000).default(""),
    mode: z.enum(["send", "draft"]).default("send"),
    threadId: objectId.optional(),
    attachments: z.array(attachmentSchema).max(10).default([]),
  })
  .strict()
  .refine((v) => v.mode === "draft" || v.to.length + v.cc.length + v.bcc.length > 0, {
    message: "At least one recipient is required to send",
    path: ["to"],
  });

export const patchMessageSchema = z
  .object({
    to: emailList.optional(),
    cc: emailList.optional(),
    bcc: emailList.optional(),
    subject: z.string().trim().max(300).optional(),
    body: z.string().max(50000).optional(),
    attachments: z.array(attachmentSchema).max(10).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "Empty patch" });

export const patchThreadSchema = z
  .object({
    read: z.boolean().optional(),
    starred: z.boolean().optional(),
    muted: z.boolean().optional(),
    folder: z.enum(["inbox", "sent", "drafts", "trash", "spam", "all", "outbox"]).optional(),
    snoozedUntil: z.string().datetime().nullable().optional(),
    labelIds: z.array(objectId).max(50).optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: "Empty patch" });

export const bulkThreadSchema = z
  .object({
    ids: z.array(objectId).min(1).max(100),
    action: z.enum(["archive", "trash", "restore", "read", "unread", "star", "unstar", "spam", "deleteForever"]),
  })
  .strict();

export const threadListQuerySchema = z.object({
  folder: z.enum(["inbox", "starred", "snoozed", "sent", "drafts", "trash", "spam", "all", "outbox"]).default("inbox"),
  labelId: objectId.optional(),
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().max(500).optional(),
});
