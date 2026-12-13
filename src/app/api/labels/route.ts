import { requireUser } from "@/lib/auth";
import { listLabels, createLabel } from "@/lib/services/label-service";
import { createLabelSchema } from "@/lib/schemas";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    const labels = await listLabels(user);
    return ok(labels);
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = createLabelSchema.parse(await req.json());
    const label = await createLabel(user, body);
    return ok({ label }, 201);
  } catch (e) {
    return errorResponse(e);
  }
}
