import { connectDB } from "../db";
import { Label, Thread } from "../models";
import { conflict, notFound } from "../errors";
import { serializeLabel } from "../serialize";
import { publish } from "../events";
import type { SessionUser } from "../auth";

export async function listLabels(user: SessionUser) {
  await connectDB();
  const labels = await Label.find({ ownerId: user.id }).sort({ name: 1 }).lean();
  return labels.map((l) => serializeLabel(l as never));
}

export async function createLabel(user: SessionUser, input: { name: string; color: string }) {
  await connectDB();
  const existing = await Label.findOne({ ownerId: user.id, name: input.name }).lean();
  if (existing) throw conflict("A label with this name already exists");
  const label = await Label.create({ ownerId: user.id, name: input.name, color: input.color });
  publish({ type: "label.created", entity: "label", entityId: String(label._id) });
  return serializeLabel(label.toObject() as never);
}

async function loadOwnedLabel(userId: string, labelId: string) {
  await connectDB();
  const l = await Label.findOne({ _id: labelId, ownerId: userId }).lean();
  if (!l) throw notFound("Label not found");
  return l;
}

export async function patchLabel(user: SessionUser, labelId: string, patch: { name?: string; color?: string }) {
  await loadOwnedLabel(user.id, labelId);
  if (patch.name) {
    const dup = await Label.findOne({ ownerId: user.id, name: patch.name, _id: { $ne: labelId } }).lean();
    if (dup) throw conflict("A label with this name already exists");
  }
  const updated = await Label.findOneAndUpdate({ _id: labelId, ownerId: user.id }, { $set: patch }, { new: true }).lean();
  if (!updated) throw notFound("Label not found");
  publish({ type: "label.updated", entity: "label", entityId: labelId });
  return serializeLabel(updated as never);
}

export async function deleteLabel(user: SessionUser, labelId: string) {
  await loadOwnedLabel(user.id, labelId);
  await Label.deleteOne({ _id: labelId, ownerId: user.id });
  await Thread.updateMany({ ownerId: user.id }, { $pull: { labelIds: labelId } });
  publish({ type: "label.deleted", entity: "label", entityId: labelId });
  return { id: labelId, deleted: true };
}
