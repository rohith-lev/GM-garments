import type { NextRequest } from "next/server";

import { authenticateAdmin } from "@/lib/auth/admin-login";
import { toPublicUser } from "@/lib/auth/serializers";
import { createSession } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security/origin";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { requestMeta } from "@/lib/security/request-meta";
import { adminLoginSchema } from "@/lib/validation/auth";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body = await readJson(request);
    const parsed = adminLoginSchema.safeParse(body);

    if (!parsed.success) {
      return handleApiError(parsed.error);
    }

    const meta = requestMeta(request);

    if (meta.ipHash) {
      await consumeRateLimit({
        key: `admin:login:ip:${meta.ipHash}`,
        limit: 15,
        windowSeconds: 15 * 60,
      });
    }

    await consumeRateLimit({
      key: `admin:login:email:${parsed.data.email}`,
      limit: 8,
      windowSeconds: 15 * 60,
    });

    const user = await authenticateAdmin(parsed.data, meta);

    await createSession(user.id, "ADMIN", {
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return apiSuccess({ user: toPublicUser(user) });
  } catch (error) {
    return handleApiError(error);
  }
}
