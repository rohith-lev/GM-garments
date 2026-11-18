import type { NextRequest } from "next/server";

import { normalizeIdentifier } from "@/lib/auth/identifier";
import { verifyOtp } from "@/lib/auth/otp";
import { toPublicUser } from "@/lib/auth/serializers";
import { createSession } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security/origin";
import { requestMeta } from "@/lib/security/request-meta";
import { verifyOtpSchema } from "@/lib/validation/auth";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const meta = requestMeta(request);
    const body = await readJson(request);
    const parsed = verifyOtpSchema.safeParse(body);

    if (!parsed.success) {
      return handleApiError(parsed.error);
    }

    const recipient = normalizeIdentifier(parsed.data.identifier);
    const result = await verifyOtp(recipient, parsed.data.code, meta);

    await createSession(result.user.id, "CUSTOMER", {
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return apiSuccess({
      user: toPublicUser(result.user),
      isNewUser: result.isNewUser,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
