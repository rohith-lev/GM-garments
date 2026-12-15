import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";
import { appUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = appUrl.origin;

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: "daily", priority: 1.0 },
    { url: `${baseUrl}/products`, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/offers`, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/policies/contact`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/policies/shipping`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/policies/refund`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/policies/terms`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${baseUrl}/policies/privacy`, changeFrequency: "monthly", priority: 0.4 },
  ];

  const now = new Date();
  const [categories, products, offers, combos] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true, isDeleted: false },
      select: { slug: true, updatedAt: true },
    }),
    prisma.product.findMany({
      where: { status: "PUBLISHED", isDeleted: false },
      select: { slug: true, updatedAt: true },
      take: 5000,
    }),
    prisma.offer.findMany({
      where: {
        isActive: true,
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gte: now } }],
      },
      select: { slug: true, updatedAt: true },
    }),
    prisma.comboOffer.findMany({
      where: {
        isActive: true,
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gte: now } }],
      },
      select: { slug: true, updatedAt: true },
    }),
  ]);

  const categoryRoutes: MetadataRoute.Sitemap = categories.map((c) => ({
    url: `${baseUrl}/products?category=${encodeURIComponent(c.slug)}`,
    lastModified: c.updatedAt,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  const offerRoutes: MetadataRoute.Sitemap = [...offers, ...combos].map((o) => ({
    url: `${baseUrl}/offers/${encodeURIComponent(o.slug)}`,
    lastModified: o.updatedAt,
    changeFrequency: "daily",
    priority: 0.8,
  }));

  const productRoutes: MetadataRoute.Sitemap = products.map((p) => ({
    url: `${baseUrl}/products/${p.slug}`,
    lastModified: p.updatedAt,
    changeFrequency: "daily",
    priority: 0.8,
  }));

  return [...staticRoutes, ...categoryRoutes, ...offerRoutes, ...productRoutes];
}
