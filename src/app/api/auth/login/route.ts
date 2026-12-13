import { loginSchema } from "@/lib/schemas";
import { loginUser } from "@/lib/services/auth-service";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const body = loginSchema.parse(await req.json());
    const user = await loginUser(body);
    return ok({ user });
  } catch (e) {
    return errorResponse(e);
  }
}
