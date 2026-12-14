import { requireUser } from "@/lib/auth";
import { runFilterOnExisting } from "@/lib/services/filter-service";
import { objectId } from "@/lib/schemas";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await ctx.params;
    objectId.parse(id);
    const result = await runFilterOnExisting(user, id);
    return ok(result);
  } catch (e) {
    return errorResponse(e);
  }
}
