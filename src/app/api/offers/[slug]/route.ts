import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { apiSuccess, handleApiError } from "@/lib/utils/api";
import { NotFoundError } from "@/lib/utils/errors";
import { toProductCard } from "@/lib/catalog/serializers";
import { PRODUCT_CARD_SELECT } from "@/lib/catalog/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const { slug } = await params;
    const now = new Date();

    // 1. Check if it's a Custom Offer
    const offer = await prisma.offer.findUnique({
      where: { slug },
      include: {
        categories: { select: { categoryId: true } },
        brands: { select: { brandId: true } },
        tags: { select: { tagId: true } },
        products: { select: { productId: true } },
      },
    });

    if (offer) {
      const isLive = offer.isActive && offer.startsAt <= now && (!offer.endsAt || offer.endsAt >= now);

      // Build target product query
      const where: any = { status: "PUBLISHED", isDeleted: false };
      const orClauses: any[] = [];

      if (offer.appliesToAll) {
        // All published products match
      } else {
        if (offer.products.length) {
          orClauses.push({ id: { in: offer.products.map((p) => p.productId) } });
        }
        if (offer.categories.length) {
          orClauses.push({ categoryId: { in: offer.categories.map((c) => c.categoryId) } });
        }
        if (offer.brands.length) {
          orClauses.push({ brandId: { in: offer.brands.map((b) => b.brandId) } });
        }
        if (offer.tags.length) {
          orClauses.push({ tags: { some: { tagId: { in: offer.tags.map((t) => t.tagId) } } } });
        }

        if (orClauses.length) {
          where.OR = orClauses;
        }
      }

      const products = await prisma.product.findMany({
        where,
        select: PRODUCT_CARD_SELECT,
        take: 40,
        orderBy: [{ isFeatured: "desc" }, { soldCount: "desc" }],
      });

      return apiSuccess({
        kind: "CUSTOM",
        offer,
        isLive,
        products: products.map(toProductCard),
      });
    }

    // 2. Check if it's a Combo Offer
    const combo = await prisma.comboOffer.findUnique({
      where: { slug },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                slug: true,
                minPricePaise: true,
                maxPricePaise: true,
                maxMrpPaise: true,
                images: { take: 1, select: { publicId: true, altText: true } },
              },
            },
            variant: {
              select: {
                id: true,
                sku: true,
                size: true,
                colorName: true,
                pricePaise: true,
                mrpPaise: true,
                inventory: { select: { onHand: true } },
              },
            },
          },
        },
      },
    });

    if (combo) {
      const isLive = combo.isActive && combo.startsAt <= now && (!combo.endsAt || combo.endsAt >= now);

      let bundleBasePaise = 0;
      let minStock = Infinity;

      for (const item of combo.items) {
        const price = item.variant?.pricePaise ?? item.product.minPricePaise;
        bundleBasePaise += price * item.quantity;
        const stock = item.variant?.inventory?.onHand ?? 0;
        const possible = Math.floor(stock / item.quantity);
        if (possible < minStock) minStock = possible;
      }

      let finalPricePaise = bundleBasePaise;
      if (combo.comboPricePaise != null) {
        finalPricePaise = combo.comboPricePaise;
      } else if (combo.discountPercent != null) {
        finalPricePaise = Math.round((bundleBasePaise * (100 - combo.discountPercent)) / 100);
      }

      const savingsPaise = Math.max(0, bundleBasePaise - finalPricePaise);

      return apiSuccess({
        kind: "COMBO",
        combo,
        isLive,
        isAvailable: minStock > 0 && minStock !== Infinity,
        availableBundles: minStock > 0 && minStock !== Infinity ? minStock : 0,
        bundleBasePaise,
        finalPricePaise,
        savingsPaise,
      });
    }

    throw new NotFoundError("Offer not found.");
  } catch (error) {
    return handleApiError(error);
  }
}

