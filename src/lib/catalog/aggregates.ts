import "server-only";

import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

type Client = Prisma.TransactionClient | typeof prisma;

/**
 * Recomputes the denormalised product columns used by cards, filters and search.
 * Every variant, inventory or publishing change must run this.
 */
export async function recalculateProductMetrics(
  productId: string,
  client: Client = prisma,
): Promise<void> {
  const product = await client.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      name: true,
      category: { select: { name: true, path: true } },
      brand: { select: { name: true } },
      tags: { select: { tag: { select: { name: true } } } },
      variants: {
        where: { isActive: true },
        select: {
          pricePaise: true,
          mrpPaise: true,
          size: true,
          colorName: true,
          sku: true,
          inventory: { select: { onHand: true, reserved: true } },
        },
      },
    },
  });

  if (!product) return;

  let minPrice = 0;
  let maxPrice = 0;
  let maxMrp = 0;
  let totalStock = 0;
  const sizes = new Set<string>();
  const colors = new Set<string>();

  for (const variant of product.variants) {
    minPrice = minPrice === 0 ? variant.pricePaise : Math.min(minPrice, variant.pricePaise);
    maxPrice = Math.max(maxPrice, variant.pricePaise);
    maxMrp = Math.max(maxMrp, variant.mrpPaise);

    const available = variant.inventory
      ? Math.max(0, variant.inventory.onHand - variant.inventory.reserved)
      : 0;
    totalStock += available;

    if (variant.size) sizes.add(variant.size);
    if (variant.colorName) colors.add(variant.colorName);
  }

  const searchText = [
    product.name,
    product.brand?.name,
    product.category.name,
    product.category.path.replaceAll("/", " ").replaceAll("-", " "),
    ...product.tags.map((entry) => entry.tag.name),
    ...sizes,
    ...colors,
    ...product.variants.map((variant) => variant.sku),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  await client.product.update({
    where: { id: productId },
    data: {
      minPricePaise: minPrice,
      maxPricePaise: maxPrice,
      maxMrpPaise: maxMrp,
      totalStock,
      inStock: totalStock > 0,
      searchText,
    },
  });
}

/**
 * Recalculates a product's rating from its published reviews.
 */
export async function recalculateProductRating(
  productId: string,
  client: Client = prisma,
): Promise<void> {
  const aggregate = await client.review.aggregate({
    where: { productId, status: "APPROVED" },
    _avg: { rating: true },
    _count: true,
  });

  await client.product.update({
    where: { id: productId },
    data: {
      ratingAvg: Number((aggregate._avg?.rating ?? 0).toFixed(2)),
      ratingCount: aggregate._count,
    },
  });
}

/**
 * Recalculates sold counts from paid, non-cancelled order items.
 */
export async function recalculateProductSold(
  productId: string,
  client: Client = prisma,
): Promise<void> {
  const aggregate = await client.orderItem.aggregate({
    where: {
      productId,
      order: {
        status: {
          in: ["PAID", "PACKED", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "RETURN_REQUESTED"],
        },
      },
    },
    _sum: { quantity: true },
  });

  await client.product.update({
    where: { id: productId },
    data: { soldCount: aggregate._sum.quantity ?? 0 },
  });
}
