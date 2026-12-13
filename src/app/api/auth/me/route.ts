import { getSessionUser, requireUser } from "@/lib/auth";
import { getMe, patchMe } from "@/lib/services/auth-service";
import { patchMeSchema } from "@/lib/schemas";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    const session = await getSessionUser();
    if (!session) return ok({ user: null });
    const user = await getMe(session.id);
    return ok({ user });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await requireUser();
    const body = patchMeSchema.parse(await req.json());
    const user = await patchMe(session.id, body as Record<string, unknown>);
    return ok({ user });
  } catch (e) {
    return errorResponse(e);
  }
}
