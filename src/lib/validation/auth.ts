import { z } from "zod";

export const requestOtpSchema = z.object({
  identifier: z.string().trim().min(3).max(254),
});

export const verifyOtpSchema = z.object({
  identifier: z.string().trim().min(3).max(254),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit verification code."),
});

export const adminLoginSchema = z.object({
  email: z.email("Enter a valid email address.").trim().toLowerCase(),
  password: z.string().min(1, "Enter your password.").max(200),
});
