import { requireUser } from "@/lib/auth";
import { listThreads, bulkAction } from "@/lib/services/thread-service";
import { threadListQuerySchema, bulkThreadSchema } from "@/lib/schemas";
import { errorResponse, ok } from "@/lib/errors";

export async function GET(req: Request) {
  try {
    const user = await requireUser();
    const url = new URL(req.url);
    const rawLimit = parseInt(url.searchParams.get("limit") ?? "25", 10);
    const clampedLimit = Number.isNaN(rawLimit) ? 25 : Math.min(100, Math.max(1, rawLimit));
    const q = threadListQuerySchema.parse({
      folder: url.searchParams.get("folder") ?? "inbox",
      labelId: url.searchParams.get("labelId") ?? undefined,
      q: url.searchParams.get("q") ?? undefined,
      limit: clampedLimit,
      cursor: url.searchParams.get("cursor") ?? undefined,
    });
    const result = await listThreads(user, q);
    return ok(result.threads, 200, { nextCursor: result.nextCursor });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = bulkThreadSchema.parse(await req.json());
    const result = await bulkAction(user, body.ids, body.action);
    return ok(result);
  } catch (e) {
    return errorResponse(e);
  }
}
