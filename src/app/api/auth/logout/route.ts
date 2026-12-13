import { logoutUser } from "@/lib/services/auth-service";
import { errorResponse, ok } from "@/lib/errors";

export async function POST() {
  try {
    await logoutUser();
    return ok({ loggedOut: true });
  } catch (e) {
    return errorResponse(e);
  }
}
