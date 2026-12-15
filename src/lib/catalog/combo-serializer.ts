import "server-only";

import { prisma } from "@/lib/db";
import { imageUrl } from "@/lib/catalog/media";

export async function getActiveSerializedCombos(take?: number) {
  const now = new Date();
  const rawCombos = await prisma.comboOffer.findMany({
    where: {
      isActive: true,
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gte: now } }],
    },
    include: {
      items: {
        include: {
          product: {
            select: {
              id: true,
              name: true,
              slug: true,
              status: true,
              isDeleted: true,
              minPricePaise: true,
              maxMrpPaise: true,
              images: { take: 1, select: { publicId: true, altText: true } },
              variants: {
                where: { isActive: true, isDeleted: false },
                orderBy: [{ position: "asc" }, { pricePaise: "asc" }],
                take: 1,
                select: {
                  id: true,
                  size: true,
                  colorName: true,
                  sku: true,
                  pricePaise: true,
                  mrpPaise: true,
                  isActive: true,
                  isDeleted: true,
                },
              },
            },
          },
          variant: {
            select: {
              id: true,
              size: true,
              colorName: true,
              sku: true,
              pricePaise: true,
              mrpPaise: true,
              isActive: true,
              isDeleted: true,
            },
          },
        },
      },
    },
    ...(take ? { take } : {}),
    orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
  });

  return rawCombos.map((c) => ({
    id: c.id,
    title: c.title,
    slug: c.slug,
    description: c.description,
    comboPricePaise: c.comboPricePaise,
    discountPercent: c.discountPercent,
    items: c.items
      .map((it) => {
        if (it.product.status !== "PUBLISHED" || it.product.isDeleted) return null;
        const explicitVariantValid =
          it.variant && it.variant.isActive && !it.variant.isDeleted ? it.variant : null;
        const resolvedVariant = explicitVariantValid ?? it.product.variants[0] ?? null;
        if (!resolvedVariant) return null;
        return {
          id: it.id,
          productId: it.productId,
          variantId: resolvedVariant.id,
          quantity: it.quantity,
          productName: it.product.name,
          productSlug: it.product.slug,
          variantLabel: `${resolvedVariant.size || "M"} • ${resolvedVariant.colorName || "Pure"}`,
          pricePaise: resolvedVariant.pricePaise,
          mrpPaise: resolvedVariant.mrpPaise || it.product.maxMrpPaise,
          imageUrl: imageUrl(it.product.images[0]?.publicId, 240),
          sku: resolvedVariant.sku,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null),
  }));
}
