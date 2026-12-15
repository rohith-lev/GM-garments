import "server-only";

import { prisma } from "@/lib/db";

const SMS_OTP_SETTING_KEY = "auth.sms_otp_enabled";

export async function getSmsOtpEnabled(): Promise<boolean> {
  const row = await prisma.setting.findUnique({
    where: { key: SMS_OTP_SETTING_KEY },
    select: { value: true },
  });
  if (!row || typeof row.value !== "object" || row.value === null) {
    return true;
  }
  const val = row.value as { enabled?: unknown };
  return typeof val.enabled === "boolean" ? val.enabled : true;
}

export async function setSmsOtpEnabled(enabled: boolean, updatedById: string): Promise<boolean> {
  await prisma.setting.upsert({
    where: { key: SMS_OTP_SETTING_KEY },
    update: {
      value: { enabled },
      updatedById,
    },
    create: {
      key: SMS_OTP_SETTING_KEY,
      group: "auth",
      value: { enabled },
      isPublic: false,
      updatedById,
    },
  });
  return enabled;
}
