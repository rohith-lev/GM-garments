import type { NextRequest } from "next/server";

import { destroySession } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    await destroySession("CUSTOMER");
    return apiSuccess({ signedOut: true });
  } catch (error) {
    return handleApiError(error);
  }
}
