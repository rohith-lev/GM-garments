import "server-only";

import { env } from "@/lib/env";
import type { OtpChannel } from "@prisma/client";

type OtpDelivery = {
  identifier: string;
  channel: OtpChannel;
  code: string;
};

export type DeliveryResult = {
  success: boolean;
  error?: string;
};

export async function deliverOtp({ identifier, channel, code }: OtpDelivery): Promise<DeliveryResult> {
  // If dev mode is enabled, print to server console for testing/debugging
  if (env.OTP_DEV_MODE) {
    console.info(`[OTP] ${channel} ${identifier}: ${code}`);
  }

  // If OTP SMS is paused, skip external Fast2SMS dispatch to protect wallet balance
  if (env.PAUSE_OTP_SMS) {
    console.info(`[OTP PAUSED] Real SMS dispatch to ${identifier} paused. Dev code: ${code}`);
    return { success: true };
  }

  let deliveryResult: DeliveryResult = { success: true };

  // 1. Fast2SMS Integration for Indian mobile numbers
  if (channel === "SMS" && env.FAST2SMS_API_KEY) {
    const cleanNumber = identifier.replace(/\D/g, "").slice(-10);
    if (cleanNumber.length === 10) {
      try {
        const response = await fetch("https://www.fast2sms.com/dev/bulkV2", {
          method: "POST",
          headers: {
            Authorization: env.FAST2SMS_API_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            route: "q",
            message: `Your GM Garments verification code is ${code}. Valid for 5 minutes. Please do not share this OTP with anyone.`,
            numbers: cleanNumber,
          }),
          cache: "no-store",
        });

        const data = await response.json();
        if (data.return) {
          console.info(`[Fast2SMS] Dispatched OTP to ${cleanNumber}. Request ID: ${data.request_id}`);
          return { success: true };
        } else {
          const rawMsg = Array.isArray(data.message) ? data.message.join(", ") : String(data.message || "");
          const isRechargeRequired = rawMsg.toLowerCase().includes("100 inr") || rawMsg.toLowerCase().includes("transaction");
          const errorMsg = isRechargeRequired
            ? "Fast2SMS requires an initial minimum wallet recharge of ₹100 on fast2sms.com before dispatching SMS to mobile numbers."
            : rawMsg || "Fast2SMS failed to dispatch SMS";

          console.error(`[Fast2SMS Error] Failed to send SMS to ${cleanNumber}:`, rawMsg);
          deliveryResult = { success: false, error: errorMsg };

          if (!env.OTP_DEV_MODE && !env.OTP_WEBHOOK_URL) {
            throw new Error(`SMS delivery failed: ${errorMsg}`);
          }
        }
      } catch (err: any) {
        console.error(`[Fast2SMS Exception]`, err);
        deliveryResult = { success: false, error: err.message || "Failed to reach Fast2SMS gateway" };
        if (!env.OTP_DEV_MODE && !env.OTP_WEBHOOK_URL) {
          throw err;
        }
      }
    }
  }

  // 2. Generic Webhook Integration (for custom SMS/Email gateways)
  if (env.OTP_WEBHOOK_URL) {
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
      throw new Error(`OTP webhook delivery failed with status ${response.status}.`);
    }
    return { success: true };
  }

  // 3. Fallback check if no provider configured outside dev mode
  if (!env.OTP_DEV_MODE && !env.FAST2SMS_API_KEY && !env.OTP_WEBHOOK_URL) {
    throw new Error(
      "OTP delivery is not configured. Set FAST2SMS_API_KEY or OTP_WEBHOOK_URL.",
    );
  }

  return deliveryResult;
}
