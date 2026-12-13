import { requireUser } from "@/lib/auth";
import { getCounts } from "@/lib/services/thread-service";
import { errorResponse, ok } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    const counts = await getCounts(user);
    return ok(counts);
  } catch (e) {
    return errorResponse(e);
  }
}
