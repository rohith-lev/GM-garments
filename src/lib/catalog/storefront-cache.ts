import "server-only";

import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/db";
import { getCategoryTree, listStorefrontProducts } from "@/lib/catalog/queries";
import { categoryCirclesService } from "@/lib/catalog/category-circles-service";
import { getActiveSerializedCombos } from "@/lib/catalog/combo-serializer";
import { productListQuerySchema } from "@/lib/validation/catalog";

export const getCachedHomeData = unstable_cache(
  async () => {
    const now = new Date();
    const [
      banners,
      categoryCircles,
      categoryTree,
      trendingRes,
      activewearRes,
      menRes,
      womenRes,
      footwearRes,
      bagsRes,
      homeCombos,
    ] = await Promise.all([
      prisma.banner.findMany({
        where: {
          isActive: true,
          placement: "HOME_HERO",
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gte: now } }],
        },
        orderBy: [{ priority: "asc" }, { createdAt: "asc" }],
      }),
      categoryCirclesService.findMany({ isActive: true }),
      getCategoryTree(),
      listStorefrontProducts(productListQuerySchema.parse({ sort: "popular", perPage: "10" })),
      listStorefrontProducts(productListQuerySchema.parse({ category: "activewear-fitness", perPage: "6" })),
      listStorefrontProducts(productListQuerySchema.parse({ category: "men", perPage: "6" })),
      listStorefrontProducts(productListQuerySchema.parse({ category: "women", perPage: "6" })),
      listStorefrontProducts(productListQuerySchema.parse({ category: "footwear", perPage: "6" })),
      listStorefrontProducts(productListQuerySchema.parse({ category: "bags-luggage", perPage: "6" })),
      getActiveSerializedCombos(4),
    ]);

    return {
      banners,
      categoryCircles,
      categoryTree,
      trendingItems: trendingRes.items,
      activewearItems: activewearRes.items,
      menItems: menRes.items,
      womenItems: womenRes.items,
      footwearItems: footwearRes.items,
      bagsItems: bagsRes.items,
      homeCombos,
    };
  },
  ["storefront-home-data-v1"],
  { revalidate: 45, tags: ["storefront"] },
);

export const getCachedOffersData = unstable_cache(
  async () => {
    const now = new Date();
    const [categoryTree, offers, serializedCombos, coupons] = await Promise.all([
      getCategoryTree(),
      prisma.offer.findMany({
        where: {
          isActive: true,
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gte: now } }],
        },
        orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      }),
      getActiveSerializedCombos(),
      prisma.coupon.findMany({
        where: {
          isActive: true,
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gte: now } }],
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    return {
      categoryTree,
      offers: offers.map((o) => ({
        id: o.id,
        title: o.title,
        slug: o.slug,
        description: o.description,
        type: o.type,
        valuePercent: o.valuePercent,
        valuePaise: o.valuePaise,
        maxDiscountPaise: o.maxDiscountPaise,
        minCartPaise: o.minCartPaise,
        startsAt: o.startsAt.toISOString(),
        endsAt: o.endsAt ? o.endsAt.toISOString() : null,
      })),
      serializedCombos,
      coupons: coupons.map((c) => ({
        id: c.id,
        code: c.code,
        description: c.description,
        discountType: c.discountType,
        valuePercent: c.valuePercent,
        valuePaise: c.valuePaise,
        minCartPaise: c.minCartPaise,
        maxDiscountPaise: c.maxDiscountPaise,
        endsAt: c.endsAt ? c.endsAt.toISOString() : null,
      })),
    };
  },
  ["storefront-offers-data-v1"],
  { revalidate: 45, tags: ["storefront"] },
);
