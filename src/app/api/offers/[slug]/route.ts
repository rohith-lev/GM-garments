import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { requestMeta } from "@/lib/security/request-meta";
import { apiSuccess, handleApiError } from "@/lib/utils/api";
import { NotFoundError } from "@/lib/utils/errors";
import { toProductCard } from "@/lib/catalog/serializers";
import { PRODUCT_CARD_SELECT } from "@/lib/catalog/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ slug: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    const meta = requestMeta(request);
    await consumeRateLimit({
      key: `offer:slug:${meta.rateLimitKey}`,
      limit: 120,
      windowSeconds: 60,
    });
    const { slug } = await params;
    const now = new Date();

    // 1. Check if it's a Custom Offer
    const offer = await prisma.offer.findUnique({
      where: { slug },
      select: {
        id: true,
        kind: true,
        type: true,
        title: true,
        slug: true,
        description: true,
        code: true,
        valuePercent: true,
        valuePaise: true,
        maxDiscountPaise: true,
        minCartPaise: true,
        minQuantity: true,
        buyQuantity: true,
        getQuantity: true,
        getPercentOff: true,
        priority: true,
        stackable: true,
        appliesToAll: true,
        showCountdown: true,
        desktopImagePublicId: true,
        mobileImagePublicId: true,
        bannerAlt: true,
        linkUrl: true,
        ctaLabel: true,
        terms: true,
        startsAt: true,
        endsAt: true,
        isActive: true,
        categories: { select: { categoryId: true } },
        brands: { select: { brandId: true } },
        tags: { select: { tagId: true } },
        products: { select: { productId: true } },
      },
    });

    if (offer) {
      const isLive = offer.isActive && offer.startsAt <= now && (!offer.endsAt || offer.endsAt >= now);
      if (!isLive) {
        throw new NotFoundError("Offer not found.");
      }

      const publicOffer = {
        id: offer.id,
        kind: offer.kind,
        type: offer.type,
        title: offer.title,
        slug: offer.slug,
        description: offer.description,
        code: offer.code,
        valuePercent: offer.valuePercent,
        valuePaise: offer.valuePaise,
        maxDiscountPaise: offer.maxDiscountPaise,
        minCartPaise: offer.minCartPaise,
        minQuantity: offer.minQuantity,
        buyQuantity: offer.buyQuantity,
        getQuantity: offer.getQuantity,
        getPercentOff: offer.getPercentOff,
        priority: offer.priority,
        stackable: offer.stackable,
        appliesToAll: offer.appliesToAll,
        showCountdown: offer.showCountdown,
        desktopImagePublicId: offer.desktopImagePublicId,
        mobileImagePublicId: offer.mobileImagePublicId,
        bannerAlt: offer.bannerAlt,
        linkUrl: offer.linkUrl,
        ctaLabel: offer.ctaLabel,
        terms: offer.terms,
        startsAt: offer.startsAt,
        endsAt: offer.endsAt,
        isActive: offer.isActive,
      };

      // Build target product query
      const where: Record<string, unknown> = {
        status: "PUBLISHED",
        isDeleted: false,
        category: { isActive: true, isDeleted: false },
      };
      const orClauses: Record<string, unknown>[] = [];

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

        if (orClauses.length === 0) {
          return apiSuccess({
            kind: "CUSTOM",
            offer: publicOffer,
            isLive,
            products: [],
          });
        }
        where.OR = orClauses;
      }

      const products = await prisma.product.findMany({
        where,
        select: PRODUCT_CARD_SELECT,
        take: 40,
        orderBy: [{ isFeatured: "desc" }, { soldCount: "desc" }],
      });

      return apiSuccess({
        kind: "CUSTOM",
        offer: publicOffer,
        isLive,
        products: products.map(toProductCard),
      });
    }

    // 2. Check if it's a Combo Offer
    const combo = await prisma.comboOffer.findUnique({
      where: { slug },
      select: {
        id: true,
        title: true,
        slug: true,
        description: true,
        imagePublicId: true,
        comboPricePaise: true,
        discountPercent: true,
        priority: true,
        startsAt: true,
        endsAt: true,
        isActive: true,
        items: {
          select: {
            id: true,
            quantity: true,
            productId: true,
            variantId: true,
            product: {
              select: {
                id: true,
                name: true,
                slug: true,
                status: true,
                isDeleted: true,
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
                isActive: true,
                isDeleted: true,
                inventory: { select: { onHand: true, reserved: true } },
              },
            },
          },
        },
      },
    });

    if (combo) {
      const isLive = combo.isActive && combo.startsAt <= now && (!combo.endsAt || combo.endsAt >= now);
      if (!isLive) {
        throw new NotFoundError("Offer not found.");
      }

      const hasUnavailableItem = combo.items.some(
        (item) =>
          item.product.status !== "PUBLISHED" ||
          item.product.isDeleted ||
          (item.variant && (!item.variant.isActive || item.variant.isDeleted)),
      );
      if (hasUnavailableItem || combo.items.length === 0) {
        throw new NotFoundError("Offer not found.");
      }

      let bundleBasePaise = 0;
      let minStock = Infinity;

      const publicItems = combo.items.map((item) => {
        const price = item.variant?.pricePaise ?? item.product.minPricePaise;
        bundleBasePaise += price * item.quantity;
        const available = Math.max(
          0,
          (item.variant?.inventory?.onHand ?? 0) - (item.variant?.inventory?.reserved ?? 0),
        );
        const possible = Math.floor(available / item.quantity);
        if (possible < minStock) minStock = possible;

        return {
          id: item.id,
          quantity: item.quantity,
          productId: item.productId,
          variantId: item.variantId,
          product: {
            id: item.product.id,
            name: item.product.name,
            slug: item.product.slug,
            minPricePaise: item.product.minPricePaise,
            maxPricePaise: item.product.maxPricePaise,
            maxMrpPaise: item.product.maxMrpPaise,
            images: item.product.images,
          },
          variant: item.variant
            ? {
                id: item.variant.id,
                sku: item.variant.sku,
                size: item.variant.size,
                colorName: item.variant.colorName,
                pricePaise: item.variant.pricePaise,
                mrpPaise: item.variant.mrpPaise,
                inStock: available >= item.quantity,
              }
            : null,
        };
      });

      let finalPricePaise = bundleBasePaise;
      if (combo.comboPricePaise != null) {
        finalPricePaise = combo.comboPricePaise;
      } else if (combo.discountPercent != null) {
        finalPricePaise = Math.round((bundleBasePaise * (100 - combo.discountPercent)) / 100);
      }

      const savingsPaise = Math.max(0, bundleBasePaise - finalPricePaise);
      const isAvailable = minStock > 0 && minStock !== Infinity;

      return apiSuccess({
        kind: "COMBO",
        combo: {
          id: combo.id,
          title: combo.title,
          slug: combo.slug,
          description: combo.description,
          imagePublicId: combo.imagePublicId,
          comboPricePaise: combo.comboPricePaise,
          discountPercent: combo.discountPercent,
          priority: combo.priority,
          startsAt: combo.startsAt,
          endsAt: combo.endsAt,
          isActive: combo.isActive,
          items: publicItems,
        },
        isLive,
        isAvailable,
        availableBundles: isAvailable ? Math.min(10, minStock) : 0,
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

