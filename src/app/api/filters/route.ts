import { requireUser } from "@/lib/auth";
import { listFilters, createFilter } from "@/lib/services/filter-service";
import { createFilterSchema } from "@/lib/schemas";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    const filters = await listFilters(user);
    return ok(filters);
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = createFilterSchema.parse(await req.json());
    const filter = await createFilter(user, body);
    return ok({ filter }, 201);
  } catch (e) {
    return errorResponse(e);
  }
}
