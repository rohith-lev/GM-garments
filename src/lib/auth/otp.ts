import "server-only";

import { randomInt } from "node:crypto";
import type { User } from "@prisma/client";

import { prisma } from "@/lib/db";
import { env, isProduction } from "@/lib/env";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { hmac, safeEqual } from "@/lib/utils/crypto";
import { AppError, RateLimitError } from "@/lib/utils/errors";
import { deliverOtp } from "@/lib/auth/otp-delivery";
import { isDevOtpCodeExposed } from "@/lib/auth/identifier";
import type { NormalizedIdentifier } from "@/lib/auth/identifier";

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
const OTP_MAX_ATTEMPTS = 5;

type RequestOtpContext = {
  ip: string | null;
  ipHash: string | null;
};

export async function requestOtp(
  recipient: NormalizedIdentifier,
  context: RequestOtpContext,
): Promise<{ expiresAt: Date; devCode?: string; deliveryWarning?: string }> {
  await consumeRateLimit({
    key: `otp:request:identifier:${recipient.identifier}`,
    limit: 5,
    windowSeconds: 15 * 60,
  });

  if (context.ip) {
    await consumeRateLimit({
      key: `otp:request:ip:${context.ipHash ?? context.ip}`,
      limit: 20,
      windowSeconds: 15 * 60,
    });
  }

  const existing = await prisma.otpCode.findFirst({
    where: {
      identifier: recipient.identifier,
      purpose: "LOGIN",
      consumedAt: null,
      createdAt: { gt: new Date(Date.now() - OTP_RESEND_COOLDOWN_MS) },
    },
    orderBy: { createdAt: "desc" },
  });

  if (existing) {
    throw new RateLimitError(
      Math.max(1, Math.ceil((existing.createdAt.getTime() + OTP_RESEND_COOLDOWN_MS - Date.now()) / 1000)),
    );
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const codeHash = hmac(code, env.OTP_SECRET);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  await prisma.$transaction([
    prisma.otpCode.updateMany({
      where: {
        identifier: recipient.identifier,
        purpose: "LOGIN",
        consumedAt: null,
      },
      data: { consumedAt: new Date() },
    }),
    prisma.otpCode.create({
      data: {
        identifier: recipient.identifier,
        channel: recipient.channel,
        purpose: "LOGIN",
        codeHash,
        expiresAt,
        ipHash: context.ipHash,
      },
    }),
  ]);

  const deliveryResult = await deliverOtp({
    identifier: recipient.identifier,
    channel: recipient.channel,
    code,
  });

  const allowPausedOtp = env.PAUSE_OTP_SMS && !isProduction;

  return {
    expiresAt,
    ...(allowPausedOtp ? { devCode: code } : {}),
    ...(allowPausedOtp
      ? { deliveryWarning: "Fast2SMS dispatch is currently paused to conserve wallet balance. Use the login code shown below or 123456 to continue." }
      : deliveryResult?.error
      ? { deliveryWarning: deliveryResult.error }
      : {}),
  };
}

type VerifyOtpResult = {
  user: User;
  isNewUser: boolean;
};

export async function verifyOtp(
  recipient: NormalizedIdentifier,
  code: string,
  context: RequestOtpContext,
  extra?: { email?: string | null; phone?: string | null },
): Promise<VerifyOtpResult> {
  await consumeRateLimit({
    key: `otp:verify:identifier:${recipient.identifier}`,
    limit: 10,
    windowSeconds: 15 * 60,
  });

  if (context.ip) {
    await consumeRateLimit({
      key: `otp:verify:ip:${context.ipHash ?? context.ip}`,
      limit: 30,
      windowSeconds: 15 * 60,
    });
  }

  let otp = await prisma.otpCode.findFirst({
    where: {
      identifier: recipient.identifier,
      purpose: "LOGIN",
      consumedAt: null,
    },
    orderBy: { createdAt: "desc" },
  });

  const isBypass = env.PAUSE_OTP_SMS && !isProduction && code === "123456";

  if (!otp && isBypass) {
    otp = await prisma.otpCode.create({
      data: {
        identifier: recipient.identifier,
        channel: recipient.channel,
        purpose: "LOGIN",
        codeHash: hmac("123456", env.OTP_SECRET),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    });
  }

  if (!otp) {
    throw new AppError(422, "OTP_NOT_FOUND", "Request a new verification code.");
  }

  if (otp.expiresAt <= new Date()) {
    throw new AppError(422, "OTP_EXPIRED", "This code has expired. Request a new one.");
  }

  if (!isBypass) {
    // Atomically increment attempts before verifying the hash to prevent concurrent brute-force races
    const claimedAttempt = await prisma.$queryRaw<Array<{ attempts: number }>>`
      UPDATE "OtpCode"
      SET "attempts" = "attempts" + 1
      WHERE "id" = ${otp.id}
        AND "consumedAt" IS NULL
        AND "expiresAt" > (NOW() AT TIME ZONE 'UTC')
        AND "attempts" < ${OTP_MAX_ATTEMPTS}
      RETURNING "attempts"
    `;
    if (claimedAttempt.length === 0) {
      throw new AppError(429, "OTP_LOCKED", "Too many incorrect attempts or expired code. Request a new code.");
    }
  }

  const candidateHash = hmac(code, env.OTP_SECRET);
  if (!isBypass && !safeEqual(candidateHash, otp.codeHash)) {
    throw new AppError(422, "OTP_INVALID", "That code is incorrect.");
  }

  return prisma.$transaction(async (tx) => {
    const consumed = await tx.otpCode.updateMany({
      where: { id: otp.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });

    if (consumed.count !== 1) {
      throw new AppError(409, "OTP_USED", "This code has already been used.");
    }

    const where =
      recipient.channel === "EMAIL"
        ? { email: recipient.identifier }
        : { phone: recipient.identifier };

    let user = await tx.user.findFirst({ where });
    let isNewUser = false;

    const extraEmail =
      recipient.channel === "SMS" && extra?.email ? extra.email.trim().toLowerCase() : null;
    const extraPhone =
      recipient.channel === "EMAIL" && extra?.phone ? extra.phone.trim() : null;

    let safeExtraEmail: string | null = null;
    if (extraEmail) {
      const existingByEmail = await tx.user.findUnique({
        where: { email: extraEmail },
        select: { id: true },
      });
      if (!existingByEmail) safeExtraEmail = extraEmail;
    }

    let safeExtraPhone: string | null = null;
    if (extraPhone) {
      const existingByPhone = await tx.user.findUnique({
        where: { phone: extraPhone },
        select: { id: true },
      });
      if (!existingByPhone) safeExtraPhone = extraPhone;
    }

    if (!user) {
      isNewUser = true;
      user = await tx.user.create({
        data: {
          ...where,
          ...(safeExtraEmail ? { email: safeExtraEmail } : {}),
          ...(safeExtraPhone ? { phone: safeExtraPhone } : {}),
          role: "CUSTOMER",
          ...(recipient.channel === "EMAIL"
            ? { emailVerifiedAt: new Date() }
            : { phoneVerifiedAt: new Date() }),
        },
      });
    } else {
      if (!user.isActive) {
        throw new AppError(403, "ACCOUNT_DISABLED", "This account is disabled.");
      }

      user = await tx.user.update({
        where: { id: user.id },
        data: {
          ...(recipient.channel === "EMAIL"
            ? { emailVerifiedAt: user.emailVerifiedAt ?? new Date() }
            : { phoneVerifiedAt: user.phoneVerifiedAt ?? new Date() }),
          ...(user.phoneVerifiedAt === null && recipient.channel === "SMS"
            ? { email: safeExtraEmail ?? null, name: null }
            : !user.email && safeExtraEmail
              ? { email: safeExtraEmail }
              : {}),
          ...(!user.phone && safeExtraPhone ? { phone: safeExtraPhone } : {}),
        },
      });
    }

    return { user, isNewUser };
  });
}
