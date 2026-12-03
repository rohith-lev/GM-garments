import { z } from "zod";

export const categoryCircleBaseSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(60),
  href: z.string().trim().min(1, "Target URL or category path is required."),
  imageUrl: z.string().trim().min(1, "Circle image is required."),
  subtitle: z.string().trim().max(40).optional().nullable(),
  badge: z.string().trim().max(20).optional().nullable(),
  isOffer: z.boolean().default(false),
  priority: z.coerce.number().int().min(0).max(9999).default(0),
  isActive: z.boolean().default(true),
});

export const categoryCircleCreateSchema = categoryCircleBaseSchema;
export const categoryCircleUpdateSchema = categoryCircleBaseSchema.partial();

