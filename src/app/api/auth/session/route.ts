import { getCustomerSession, touchCustomerSession } from "@/lib/auth/session";
import { toPublicUser } from "@/lib/auth/serializers";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function GET() {
  try {
    const session = await getCustomerSession();
    if (session) {
      await touchCustomerSession(session.sessionId).catch(() => {});
    }
    return apiSuccess({
      user: session ? toPublicUser(session.user) : null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
