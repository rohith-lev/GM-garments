import "server-only";

import { prisma } from "@/lib/db";

export async function serializeAdminOfferById(offerId: string) {
  const offer = await prisma.offer.findUniqueOrThrow({
    where: { id: offerId },
    include: {
      categories: { select: { categoryId: true } },
      brands: { select: { brandId: true } },
      products: { select: { productId: true } },
    },
  });

  const promotedBanner = await prisma.banner.findFirst({
    where: { linkUrl: `/offers/${offer.slug}`, placement: "HOME_HERO" },
    select: { id: true, isActive: true, desktopImagePublicId: true },
  });

  return {
    ...offer,
    startsAt: offer.startsAt.toISOString(),
    endsAt: offer.endsAt ? offer.endsAt.toISOString() : null,
    categoryIds: offer.categories.map((c) => c.categoryId),
    brandIds: offer.brands.map((b) => b.brandId),
    productIds: offer.products.map((p) => p.productId),
    promotedBanner: promotedBanner
      ? {
          id: promotedBanner.id,
          isActive: promotedBanner.isActive,
          imageUrl: promotedBanner.desktopImagePublicId,
        }
      : null,
  };
}

export async function serializeAdminComboById(comboId: string) {
  const combo = await prisma.comboOffer.findUniqueOrThrow({
    where: { id: comboId },
    include: {
      items: {
        include: {
          product: { select: { id: true, name: true, slug: true, minPricePaise: true } },
          variant: { select: { id: true, size: true, colorName: true, pricePaise: true } },
        },
      },
    },
  });

  const promotedBanner = await prisma.banner.findFirst({
    where: { linkUrl: `/offers/${combo.slug}`, placement: "HOME_HERO" },
    select: { id: true, isActive: true, desktopImagePublicId: true },
  });

  return {
    ...combo,
    startsAt: combo.startsAt.toISOString(),
    endsAt: combo.endsAt ? combo.endsAt.toISOString() : null,
    items: combo.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      variantId: item.variantId,
      quantity: item.quantity,
      productName: item.product.name,
      variantLabel: item.variant
        ? `${item.variant.size || "Std"} - ${item.variant.colorName || "Default"}`
        : "Any Variant",
      pricePaise: item.variant ? item.variant.pricePaise : item.product.minPricePaise,
    })),
    promotedBanner: promotedBanner
      ? {
          id: promotedBanner.id,
          isActive: promotedBanner.isActive,
          imageUrl: promotedBanner.desktopImagePublicId,
        }
      : null,
  };
}
