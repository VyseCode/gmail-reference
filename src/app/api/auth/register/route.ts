import { registerSchema } from "@/lib/schemas";
import { registerUser } from "@/lib/services/auth-service";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const body = registerSchema.parse(await req.json());
    const user = await registerUser(body);
    return ok({ user }, 201);
  } catch (e) {
    return errorResponse(e);
  }
}
