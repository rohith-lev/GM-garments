import { getAdminSession } from "@/lib/auth/session";
import { toPublicUser } from "@/lib/auth/serializers";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session || session.user.role === "CUSTOMER") {
      return apiSuccess({ user: null });
    }
    return apiSuccess({ user: toPublicUser(session.user) });
  } catch (error) {
    return handleApiError(error);
  }
}
