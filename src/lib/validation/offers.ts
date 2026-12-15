import { z } from "zod";
import { isSafeImageRef, isSafeLinkUrl } from "@/lib/security/redirect";

const slugInput = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens.");

const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => (value === "" || value === null ? null : value));

const nullableSafeImageRef = (max: number) =>
  nullableText(max).refine((val) => !val || isSafeImageRef(val), "Invalid image reference.");

// ==========================================
// Banner Validation
// ==========================================
export const bannerBaseSchema = z.object({
  title: z.string().trim().min(2, "Enter a banner title.").max(140),
  placement: z.enum(["HOME_HERO", "HOME_PROMO", "MEGA_MENU", "OFFER_PAGE"]).default("HOME_HERO"),
  desktopImagePublicId: z
    .string()
    .trim()
    .min(1, "Desktop image is required.")
    .max(500)
    .refine(isSafeImageRef, "Invalid desktop image reference."),
  mobileImagePublicId: z
    .string()
    .trim()
    .min(1, "Mobile image is required.")
    .max(500)
    .refine(isSafeImageRef, "Invalid mobile image reference."),
  altText: z.string().trim().min(2, "Enter alt text for accessibility.").max(200),
  linkType: z.enum(["category", "product", "offer", "external"]).default("category"),
  linkUrl: z
    .string()
    .trim()
    .min(1, "Enter a link target URL.")
    .max(500)
    .refine(isSafeLinkUrl, "Use a valid relative path or http(s) URL."),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  priority: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export const bannerCreateSchema = bannerBaseSchema.refine((data) => data.endsAt > data.startsAt, {
  message: "End date must be after start date.",
  path: ["endsAt"],
});

export const bannerUpdateSchema = bannerBaseSchema.partial();

// ==========================================
// Custom Offer Validation
// ==========================================
export const offerBaseSchema = z.object({
  title: z.string().trim().min(3, "Enter an offer title.").max(160),
  slug: slugInput.optional(),
  description: nullableText(3000),
  type: z.enum(["PERCENT", "FLAT", "BUY_X_GET_Y", "FREE_SHIPPING"]),
  valuePercent: z.coerce.number().int().min(1).max(99).optional().nullable(),
  valuePaise: z.coerce.number().int().min(100).max(100_000_00).optional().nullable(),
  maxDiscountPaise: z.coerce.number().int().min(100).optional().nullable(),
  minCartPaise: z.coerce.number().int().min(0).optional().nullable(),
  buyQuantity: z.coerce.number().int().min(1).max(100).optional().nullable(),
  getQuantity: z.coerce.number().int().min(1).max(100).optional().nullable(),
  getPercentOff: z.coerce.number().int().min(1).max(100).optional().nullable(),
  priority: z.coerce.number().int().min(0).max(9999).default(0),
  stackableWithCoupons: z.boolean().default(false),
  appliesToAll: z.boolean().default(false),
  showCountdown: z.boolean().default(true),
  bannerImagePublicId: nullableSafeImageRef(500),
  promoteToBanner: z.boolean().default(false),
  bannerDesktopImage: nullableSafeImageRef(500),
  bannerMobileImage: nullableSafeImageRef(500),
  categoryIds: z.array(z.string().trim()).default([]),
  brandIds: z.array(z.string().trim()).default([]),
  tagSlugs: z.array(z.string().trim()).default([]),
  productIds: z.array(z.string().trim()).default([]),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  isActive: z.boolean().default(true),
});

export const offerCreateSchema = offerBaseSchema.refine((data) => data.endsAt > data.startsAt, {
  message: "End date must be after start date.",
  path: ["endsAt"],
});

export const offerUpdateSchema = offerBaseSchema.partial();

// ==========================================
// Combo Offer Validation
// ==========================================
export const comboItemInputSchema = z.object({
  productId: z.string().trim().min(1, "Select a product."),
  variantId: nullableText(100),
  quantity: z.coerce.number().int().min(1).max(99).default(1),
});

export const comboBaseSchema = z.object({
  title: z.string().trim().min(3, "Enter a combo bundle title.").max(160),
  slug: slugInput.optional(),
  description: nullableText(3000),
  imagePublicId: nullableSafeImageRef(500),
  promoteToBanner: z.boolean().default(false),
  bannerDesktopImage: nullableSafeImageRef(500),
  bannerMobileImage: nullableSafeImageRef(500),
  comboPricePaise: z.coerce.number().int().min(100).optional().nullable(),
  discountPercent: z.coerce.number().int().min(1).max(90).optional().nullable(),
  items: z.array(comboItemInputSchema).min(2, "A combo offer must contain at least 2 items."),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  priority: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export const comboCreateSchema = comboBaseSchema
  .refine((data) => data.endsAt > data.startsAt, {
    message: "End date must be after start date.",
    path: ["endsAt"],
  })
  .refine((data) => data.comboPricePaise != null || data.discountPercent != null, {
    message: "Either comboPricePaise or discountPercent must be specified.",
    path: ["comboPricePaise"],
  });

export const comboUpdateSchema = comboBaseSchema.partial();

// ==========================================
// Coupon Validation
// ==========================================
export const couponBaseSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(3, "Code must be at least 3 characters.")
    .max(30)
    .regex(/^[A-Z0-9_-]+$/, "Code must contain only uppercase letters, numbers, and dashes."),
  description: nullableText(1000),
  discountType: z.enum(["PERCENT", "FLAT"]).default("PERCENT"),
  valuePercent: z.coerce.number().int().min(1).max(99).optional().nullable(),
  valuePaise: z.coerce.number().int().min(100).optional().nullable(),
  maxDiscountPaise: z.coerce.number().int().min(100).optional().nullable(),
  minCartPaise: z.coerce.number().int().min(0).optional().nullable(),
  maxUses: z.coerce.number().int().min(1).optional().nullable(),
  maxUsesPerUser: z.coerce.number().int().min(1).default(1),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  isActive: z.boolean().default(true),
});

export const couponCreateSchema = couponBaseSchema.refine((data) => data.endsAt > data.startsAt, {
  message: "End date must be after start date.",
  path: ["endsAt"],
});

export const couponUpdateSchema = couponBaseSchema.partial();
