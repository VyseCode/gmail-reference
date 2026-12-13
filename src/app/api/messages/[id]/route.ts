import { requireUser } from "@/lib/auth";
import { patchDraft, deleteMessage, sendDraft } from "@/lib/services/message-service";
import { patchMessageSchema, objectId } from "@/lib/schemas";
import { errorResponse, ok } from "@/lib/errors";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = patchMessageSchema.parse(await req.json());
    const message = await patchDraft(user, id, body);
    return ok({ message });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const result = await deleteMessage(user, id);
    return ok(result);
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = (await req.json().catch(() => ({}))) as { action?: string };
    if (body.action === "send") {
      const result = await sendDraft(user, id);
      return ok(result);
    }
    return ok({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
