import type { NextRequest } from "next/server";

import { normalizeIndianPhone } from "@/lib/auth/identifier";
import { requestOtp } from "@/lib/auth/otp";
import { requestOtpSchema } from "@/lib/validation/auth";
import { assertSameOrigin } from "@/lib/security/origin";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { requestMeta } from "@/lib/security/request-meta";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const meta = requestMeta(request);

    if (meta.ip) {
      await consumeRateLimit({
        key: `otp:request:route-ip:${meta.ipHash}`,
        limit: 20,
        windowSeconds: 15 * 60,
      });
    }

    const body = await readJson(request);
    const parsed = requestOtpSchema.safeParse(body);

    if (!parsed.success) {
      return handleApiError(parsed.error);
    }

    const recipient = normalizeIndianPhone(parsed.data.identifier);
    const result = await requestOtp(recipient, meta);

    return apiSuccess({
      identifier: recipient.identifier,
      channel: recipient.channel,
      expiresAt: result.expiresAt.toISOString(),
      ...(result.devCode ? { devCode: result.devCode } : {}),
      ...(result.deliveryWarning ? { deliveryWarning: result.deliveryWarning } : {}),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
