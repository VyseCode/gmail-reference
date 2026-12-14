import { connectDB } from "../db";
import { User } from "../models";
import { hashPassword, verifyPassword, setSessionCookie, clearSessionCookie, type SessionUser } from "../auth";
import { badRequest, conflict, unauthorized } from "../errors";
import { publicUser } from "../serialize";
import { publish } from "../events";

const AVATAR_COLORS = ["#0b57d0", "#9334e6", "#d93025", "#188038", "#e37400", "#12a5af", "#b06000", "#a50e0e"];

export function avatarColorFor(email: string): string {
  let h = 0;
  for (let i = 0; i < email.length; i++) h = (h * 31 + email.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export async function registerUser(input: { name: string; email: string; password: string }) {
  await connectDB();
  const existing = await User.findOne({ email: input.email }).select("_id").lean();
  if (existing) throw conflict("An account with this email already exists");
  const passwordHash = await hashPassword(input.password);
  const user = await User.create({
    email: input.email,
    name: input.name,
    passwordHash,
    avatarColor: avatarColorFor(input.email),
  });
  const session: SessionUser = { id: String(user._id), email: user.email, name: user.name };
  await setSessionCookie(session);
  publish({ type: "user.registered", entity: "user", entityId: session.id });
  return publicUser(user.toObject() as never);
}

export async function loginUser(input: { email: string; password: string }) {
  await connectDB();
  const user = await User.findOne({ email: input.email }).select("+passwordHash").lean();
  if (!user) throw unauthorized("Invalid email or password");
  const okPw = await verifyPassword(input.password, user.passwordHash);
  if (!okPw) throw unauthorized("Invalid email or password");
  const session: SessionUser = { id: String(user._id), email: user.email, name: user.name };
  await setSessionCookie(session);
  return publicUser(user as never);
}

export async function logoutUser(): Promise<void> {
  await clearSessionCookie();
}

export async function getMe(userId: string) {
  await connectDB();
  const user = await User.findById(userId).lean();
  if (!user) return null;
  return publicUser(user as never);
}

export async function patchMe(userId: string, patch: Record<string, unknown>) {
  await connectDB();
  if (Object.keys(patch).length === 0) throw badRequest("Empty patch");
  // Cross-field signature validation against the merged state: defaults must
  // reference signatures that exist after the patch (covers partial patches
  // that only change the defaults or only change the list).
  if ("signatures" in patch || "defaultSignatureId" in patch || "defaultReplySignatureId" in patch) {
    const current = await User.findById(userId).select("signatures defaultSignatureId defaultReplySignatureId").lean();
    if (!current) throw unauthorized();
    const sigs = (patch.signatures as { id: string }[] | undefined) ?? (current.signatures ?? []);
    const ids = new Set(sigs.map((s) => s.id));
    const defNew = "defaultSignatureId" in patch ? (patch.defaultSignatureId as string | null) : (current.defaultSignatureId ?? null);
    const defReply = "defaultReplySignatureId" in patch ? (patch.defaultReplySignatureId as string | null) : (current.defaultReplySignatureId ?? null);
    if (defNew != null && !ids.has(defNew)) throw badRequest("defaultSignatureId must reference an existing signature");
    if (defReply != null && !ids.has(defReply)) throw badRequest("defaultReplySignatureId must reference an existing signature");
  }
  const user = await User.findByIdAndUpdate(userId, { $set: patch }, { new: true }).lean();
  if (!user) throw unauthorized();
  publish({ type: "user.updated", entity: "user", entityId: userId });
  return publicUser(user as never);
}
