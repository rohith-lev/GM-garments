import "server-only";

import { z } from "zod";

const booleanFromEnv = z
  .enum(["true", "false", "1", "0"])
  .default("false")
  .transform((value) => value === "true" || value === "1");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().url(),
  NEXT_PUBLIC_APP_URL: z.string().url(),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET must be at least 32 characters"),
  OTP_SECRET: z.string().min(32, "OTP_SECRET must be at least 32 characters"),
  CRON_SECRET: z.string().min(16).optional(),
  OTP_DEV_MODE: booleanFromEnv,
  PAUSE_OTP_SMS: booleanFromEnv,
  PAUSE_RAZORPAY: booleanFromEnv,
  OTP_WEBHOOK_URL: z.string().url().optional().or(z.literal("")),
  OTP_WEBHOOK_SECRET: z.string().optional(),
  FAST2SMS_API_KEY: z.string().optional(),
  ALLOW_DESIGN_SYSTEM: booleanFromEnv,
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  CLOUDINARY_UPLOAD_FOLDER: z.string().default("gm-garments"),
  POS_ORIGIN: z.string().trim().optional().or(z.literal("")),
  POS_TOKEN_SECRET: z.string().min(32).optional().or(z.literal("")),
}).superRefine((value, ctx) => {
  if (value.NODE_ENV !== "production") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  const url = new URL(value.NEXT_PUBLIC_APP_URL);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !local) {
    ctx.addIssue({
      code: "custom",
      path: ["NEXT_PUBLIC_APP_URL"],
      message: "NEXT_PUBLIC_APP_URL must use HTTPS in production.",
    });
  }

  if (value.OTP_DEV_MODE) {
    ctx.addIssue({
      code: "custom",
      path: ["OTP_DEV_MODE"],
      message: "OTP_DEV_MODE cannot be enabled in production.",
    });
  }
  if (value.PAUSE_OTP_SMS) {
    ctx.addIssue({
      code: "custom",
      path: ["PAUSE_OTP_SMS"],
      message: "PAUSE_OTP_SMS cannot be enabled in production.",
    });
  }
  if (value.ALLOW_DESIGN_SYSTEM) {
    ctx.addIssue({
      code: "custom",
      path: ["ALLOW_DESIGN_SYSTEM"],
      message: "ALLOW_DESIGN_SYSTEM cannot be enabled in production.",
    });
  }
  if (!value.PAUSE_RAZORPAY && (!value.RAZORPAY_KEY_ID?.trim() || !value.RAZORPAY_KEY_SECRET?.trim())) {
    ctx.addIssue({
      code: "custom",
      path: ["RAZORPAY_KEY_SECRET"],
      message: "RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are required when PAUSE_RAZORPAY is false.",
    });
  }
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const fields = Object.keys(parsed.error.flatten().fieldErrors).join(", ");
  throw new Error(`Invalid environment configuration. Check: ${fields}`);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === "production";
export const isDevelopment = env.NODE_ENV === "development";
export const appUrl = new URL(env.NEXT_PUBLIC_APP_URL);
export const isLocalAppUrl = appUrl.hostname === "localhost" || appUrl.hostname === "127.0.0.1";
export const isDesignSystemEnabled = !isProduction;

export const cloudinaryConfig = {
  cloudName: env.CLOUDINARY_CLOUD_NAME?.trim() || null,
  apiKey: env.CLOUDINARY_API_KEY?.trim() || null,
  apiSecret: env.CLOUDINARY_API_SECRET?.trim() || null,
  folder: env.CLOUDINARY_UPLOAD_FOLDER?.trim() || "gm-garments",
  get isConfigured() {
    return Boolean(this.cloudName && this.apiKey && this.apiSecret);
  },
};
