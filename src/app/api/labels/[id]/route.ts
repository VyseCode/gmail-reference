import { requireUser } from "@/lib/auth";
import { patchLabel, deleteLabel } from "@/lib/services/label-service";
import { patchLabelSchema, objectId } from "@/lib/schemas";
import { errorResponse, ok } from "@/lib/errors";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = patchLabelSchema.parse(await req.json());
    const label = await patchLabel(user, id, body);
    return ok({ label });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const result = await deleteLabel(user, id);
    return ok(result);
  } catch (e) {
    return errorResponse(e);
  }
}
