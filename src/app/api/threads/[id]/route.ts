import { requireUser } from "@/lib/auth";
import { getThread, patchThread, deleteThreadForever } from "@/lib/services/thread-service";
import { patchThreadSchema, objectId } from "@/lib/schemas";
import { errorResponse, ok } from "@/lib/errors";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const result = await getThread(user, id);
    return ok(result);
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = patchThreadSchema.parse(await req.json());
    const thread = await patchThread(user, id, body);
    return ok({ thread });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const result = await deleteThreadForever(user, id);
    return ok(result);
  } catch (e) {
    return errorResponse(e);
  }
}
