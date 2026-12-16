import { z } from "zod";
import { isSafeImageRef, isSafeLinkUrl } from "@/lib/security/redirect";

const slugInput = z
  .string()
  .trim()
  .min(1)
  .max(80)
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

const nullableSafeLinkUrl = (max: number) =>
  nullableText(max).refine((val) => !val || isSafeLinkUrl(val), "Use a valid /path or https:// URL.");

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(2, "Enter a category name.").max(120),
  slug: slugInput.optional(),
  parentId: z.string().trim().min(1).nullish(),
  description: nullableText(2000),
  iconName: nullableText(60),
  position: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
  showInNav: z.boolean().default(true),
  imagePublicId: nullableSafeImageRef(200),
  promoImagePublicId: nullableSafeImageRef(200),
  promoLinkUrl: nullableSafeLinkUrl(300),
  metaTitle: nullableText(160),
  metaDescription: nullableText(320),
});

export const categoryUpdateSchema = categoryCreateSchema.partial();

export const brandCreateSchema = z.object({
  name: z.string().trim().min(1, "Enter a brand name.").max(120),
  slug: slugInput.optional(),
  description: nullableText(2000),
  logoPublicId: nullableSafeImageRef(200),
  position: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export const brandUpdateSchema = brandCreateSchema.partial();

const colorHex = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit hex colour.");

export const productImageInputSchema = z.object({
  publicId: z
    .string()
    .trim()
    .min(1)
    .max(300)
    .refine(isSafeImageRef, "Invalid image reference."),
  format: z.string().trim().min(1).max(10).default("webp"),
  width: z.coerce.number().int().min(1).max(8000),
  height: z.coerce.number().int().min(1).max(8000),
  blurDataUrl: nullableText(4000),
  dominantHex: nullableText(7),
  altText: z.string().trim().min(1, "Describe the image.").max(200),
  isPrimary: z.boolean().default(false),
  position: z.coerce.number().int().min(0).max(999).default(0),
  variantIndex: z.coerce.number().int().min(0).max(50).optional(),
});

export const variantInputSchema = z.object({
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .max(64)
    .regex(/^[A-Z0-9_-]*$/, "SKU may only contain letters, numbers, underscores and hyphens.")
    .optional(),
  barcode: nullableText(64)
    .refine(
      (v) => !v || /^[A-Za-z0-9_-]+$/.test(v),
      "Barcode may only contain letters, numbers, underscores and hyphens.",
    )
    .optional(),
  size: nullableText(30),
  sizeOrder: z.coerce.number().int().min(0).max(999).default(0),
  colorName: nullableText(40),
  colorHex: colorHex.nullish(),
  pricePaise: z.coerce.number().int().min(1, "Price must be greater than zero.").max(100_000_000),
  mrpPaise: z.coerce.number().int().min(1, "MRP must be greater than zero.").max(100_000_000),
  isActive: z.boolean().default(true),
  position: z.coerce.number().int().min(0).max(999).default(0),
  weightGrams: z.coerce.number().int().min(0).max(100_000).nullish(),
  rackLocation: nullableText(60).optional(),
  sectionId: nullableText(60).optional(),
  onHand: z.coerce.number().int().min(0).max(1_000_000).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).max(10_000).default(5),
});

export const productCreateSchema = z
  .object({
    name: z.string().trim().min(3, "Enter a product name.").max(220),
    slug: slugInput.optional(),
    categoryId: z.string().trim().min(1, "Choose a category."),
    brandId: z.string().trim().min(1).nullish(),
    description: nullableText(8000),
    highlights: z.array(z.string().trim().min(1).max(200)).max(12).default([]),
    specifications: z.record(z.string(), z.string().trim().max(300)).default({}),
    hsnCode: nullableText(20),
    gstRate: z.coerce.number().int().min(0).max(28).default(5),
    countryOfOrigin: z.string().trim().min(1).max(80).default("India"),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
    isFeatured: z.boolean().default(false),
    isTrending: z.boolean().default(false),
    tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
    variants: z.array(variantInputSchema).min(1, "Add at least one size or colour.").max(60),
  })
  .refine(
    (value) => value.variants.every((variant) => variant.mrpPaise >= variant.pricePaise),
    { message: "MRP cannot be lower than the selling price.", path: ["variants"] },
  );

export const productUpdateSchema = z
  .object({
    name: z.string().trim().min(3).max(220).optional(),
    slug: slugInput.optional(),
    categoryId: z.string().trim().min(1).optional(),
    brandId: z.string().trim().min(1).nullish(),
    description: nullableText(8000),
    highlights: z.array(z.string().trim().min(1).max(200)).max(12).optional(),
    specifications: z.record(z.string(), z.string().trim().max(300)).optional(),
    hsnCode: nullableText(20),
    gstRate: z.coerce.number().int().min(0).max(28).optional(),
    countryOfOrigin: z.string().trim().min(1).max(80).optional(),
    isFeatured: z.boolean().optional(),
    isTrending: z.boolean().optional(),
    tags: z.array(z.string().trim().min(1).max(40)).max(12).optional(),
  })
  .partial();

export const productStatusSchema = z.object({
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
});

export const variantCreateSchema = variantInputSchema;
export const variantUpdateSchema = variantInputSchema.partial();

export const inventoryAdjustSchema = z
  .object({
    mode: z.enum(["DELTA", "SET"]).default("DELTA"),
    quantity: z.coerce.number().int().min(-1_000_000).max(1_000_000),
    note: z.string().trim().max(300).optional(),
  })
  .refine((value) => value.mode === "DELTA" || value.quantity >= 0, {
    message: "Quantity cannot be negative when setting stock.",
    path: ["quantity"],
  });

export const imageUpdateSchema = z
  .object({
    altText: z.string().trim().min(1).max(200).optional(),
    position: z.coerce.number().int().min(0).max(999).optional(),
    isPrimary: z.boolean().optional(),
    variantId: z.string().trim().min(1).nullish(),
  })
  .partial();

const csv = z
  .string()
  .trim()
  .max(300)
  .optional()
  .transform((value) =>
    value
      ? value
          .split(",")
          .map((entry) => entry.trim())
          .filter(Boolean)
          .slice(0, 20)
      : [],
  );

export const productListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(120).optional(),
  brand: csv,
  size: csv,
  color: csv,
  tag: csv,
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  rating: z.coerce.number().min(0).max(5).optional(),
  discount: z.coerce.number().int().min(0).max(99).optional(),
  inStock: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
  featured: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
  sort: z
    .enum(["relevance", "price-asc", "price-desc", "newest", "rating", "popular", "discount"])
    .default("relevance"),
  page: z.coerce.number().int().min(1).max(500).default(1),
  perPage: z.coerce.number().int().min(1).max(48).default(24),
});

export type ProductListQuery = z.infer<typeof productListQuerySchema>;

export const adminProductListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
  categoryId: z.string().trim().max(40).optional(),
  brandId: z.string().trim().max(40).optional(),
  stockLevel: z.enum(["inStock", "outOfStock", "lowStock"]).optional(),
  sort: z
    .enum([
      "updatedAt-desc",
      "updatedAt-asc",
      "price-desc",
      "price-asc",
      "name-asc",
      "name-desc",
      "stock-desc",
      "stock-asc",
    ])
    .default("updatedAt-desc"),
  page: z.coerce.number().int().min(1).max(500).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(20),
});

export type AdminProductListQuery = z.infer<typeof adminProductListQuerySchema>;

export const suggestionQuerySchema = z.object({
  q: z.string().trim().min(1).max(120),
});
