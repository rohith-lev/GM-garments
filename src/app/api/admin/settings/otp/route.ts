import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { requireAdminActor } from "@/lib/admin/actor";
import { writeAuditLog } from "@/lib/admin/audit";
import { getSmsOtpEnabled, setSmsOtpEnabled } from "@/lib/auth/otp-settings";
import { env } from "@/lib/env";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateOtpSettingSchema = z.object({
  smsOtpEnabled: z.boolean(),
});

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "roles.manage");
    const smsOtpEnabled = await getSmsOtpEnabled();
    return apiSuccess({
      smsOtpEnabled,
      fast2SmsConfigured: Boolean(env.FAST2SMS_API_KEY?.trim()),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "roles.manage");
    const body = await readJson(request);
    const parsed = updateOtpSettingSchema.safeParse(body);
    if (!parsed.success) {
      return handleApiError(parsed.error);
    }

    const before = await getSmsOtpEnabled();
    const smsOtpEnabled = await setSmsOtpEnabled(parsed.data.smsOtpEnabled, actor.id);

    await writeAuditLog({
      actorId: actor.id,
      action: "admin.settings.otp_updated",
      entityType: "Setting",
      entityId: "auth.sms_otp_enabled",
      before: { smsOtpEnabled: before } as Prisma.InputJsonValue,
      after: { smsOtpEnabled } as Prisma.InputJsonValue,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({
      smsOtpEnabled,
      fast2SmsConfigured: Boolean(env.FAST2SMS_API_KEY?.trim()),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
