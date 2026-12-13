import { requireUser } from "@/lib/auth";
import { createMessage } from "@/lib/services/message-service";
import { createMessageSchema } from "@/lib/schemas";
import { errorResponse, ok } from "@/lib/errors";

export async function POST(req: Request) {
  try {
    const user = await requireUser();
    const body = createMessageSchema.parse(await req.json());
    const result = await createMessage(user, body);
    return ok(result, body.mode === "draft" ? 201 : 201);
  } catch (e) {
    return errorResponse(e);
  }
}
