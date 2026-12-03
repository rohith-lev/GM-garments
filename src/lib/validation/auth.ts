import { z } from "zod";

export const requestOtpSchema = z.object({
  identifier: z.string().trim().min(10, "Enter a valid 10-digit Indian mobile number.").max(20),
  email: z.string().trim().email("Enter a valid email address.").optional().or(z.literal("")),
});

export const verifyOtpSchema = z.object({
  identifier: z.string().trim().min(10, "Enter a valid 10-digit Indian mobile number.").max(20),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit verification code."),
  email: z.string().trim().email("Enter a valid email address.").optional().or(z.literal("")),
});

export const adminLoginSchema = z.object({
  email: z.email("Enter a valid email address.").trim().toLowerCase(),
  password: z.string().min(1, "Enter your password.").max(200),
});
