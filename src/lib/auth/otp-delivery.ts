import "server-only";

import { env } from "@/lib/env";
import type { OtpChannel } from "@prisma/client";

type OtpDelivery = {
  identifier: string;
  channel: OtpChannel;
  code: string;
};

export async function deliverOtp({ identifier, channel, code }: OtpDelivery): Promise<void> {
  if (env.OTP_DEV_MODE) {
    console.info(`[OTP] ${channel} ${identifier}: ${code}`);
    return;
  }

  if (!env.OTP_WEBHOOK_URL) {
    throw new Error(
      "OTP delivery is not configured. Set OTP_WEBHOOK_URL or enable OTP_DEV_MODE outside production.",
    );
  }

  const response = await fetch(env.OTP_WEBHOOK_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(env.OTP_WEBHOOK_SECRET
        ? { Authorization: `Bearer ${env.OTP_WEBHOOK_SECRET}` }
        : {}),
    },
    body: JSON.stringify({ identifier, channel, code }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`OTP delivery failed with status ${response.status}.`);
  }
}
