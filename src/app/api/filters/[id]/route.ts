import { requireUser } from "@/lib/auth";
import { patchFilter, deleteFilter } from "@/lib/services/filter-service";
import { patchFilterSchema, objectId } from "@/lib/schemas";
import { errorResponse, ok } from "@/lib/errors";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const body = patchFilterSchema.parse(await req.json());
    const filter = await patchFilter(user, id, body);
    return ok({ filter });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const result = await deleteFilter(user, id);
    return ok(result);
  } catch (e) {
    return errorResponse(e);
  }
}
