import "server-only";

import { z } from "zod";

import { env } from "@/lib/env";

export const identifierSchema = z
  .string()
  .trim()
  .min(3, "Enter a phone number or email address.")
  .max(254);

export type NormalizedIdentifier = {
  identifier: string;
  channel: "SMS" | "EMAIL";
};

export function normalizeIndianPhone(input: string): NormalizedIdentifier {
  const value = input.trim();

  if (/[a-zA-Z@]/.test(value)) {
    throw new z.ZodError([
      {
        code: "custom",
        path: ["identifier"],
        message: "Enter a valid 10-digit Indian mobile number (not an email).",
        input: value,
      },
    ]);
  }

  const digits = value.replace(/[^\d]/g, "");
  let phone = digits;

  if (phone.length === 12 && phone.startsWith("91")) {
    phone = `+${phone}`;
  } else if (phone.length === 10) {
    phone = `+91${phone}`;
  } else if (phone.length === 11 && phone.startsWith("0")) {
    phone = `+91${phone.slice(1)}`;
  }

  if (!/^\+91[6-9]\d{9}$/.test(phone)) {
    throw new z.ZodError([
      {
        code: "custom",
        path: ["identifier"],
        message: "Enter a valid 10-digit Indian mobile number.",
        input: value,
      },
    ]);
  }

  return { identifier: phone, channel: "SMS" };
}

export function normalizeIdentifier(input: string): NormalizedIdentifier {
  const value = input.trim();

  if (value.includes("@")) {
    const email = z.email().safeParse(value.toLowerCase());
    if (!email.success) {
      throw new z.ZodError([
        {
          code: "custom",
          path: ["identifier"],
          message: "Enter a valid email address.",
          input: value,
        },
      ]);
    }
    return { identifier: email.data, channel: "EMAIL" };
  }

  const digits = value.replace(/[^\d]/g, "");
  let phone = digits;

  if (phone.length === 12 && phone.startsWith("91")) {
    phone = `+${phone}`;
  } else if (phone.length === 10) {
    phone = `+91${phone}`;
  } else if (phone.length === 11 && phone.startsWith("0")) {
    phone = `+91${phone.slice(1)}`;
  }

  if (!/^\+91[6-9]\d{9}$/.test(phone)) {
    throw new z.ZodError([
      {
        code: "custom",
        path: ["identifier"],
        message: "Enter a valid 10-digit Indian mobile number or email address.",
        input: value,
      },
    ]);
  }

  return { identifier: phone, channel: "SMS" };
}

export function isDevOtpCodeExposed(): boolean {
  return process.env.NODE_ENV !== "production" && env.OTP_DEV_MODE;
}
