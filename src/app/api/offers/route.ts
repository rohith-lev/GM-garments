import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { requestMeta } from "@/lib/security/request-meta";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const meta = requestMeta(request);
    await consumeRateLimit({
      key: `offers:list:${meta.rateLimitKey}`,
      limit: 120,
      windowSeconds: 60,
    });

    const { searchParams } = request.nextUrl;
    const filter = searchParams.get("filter") || "all"; // all | combos | custom | coupons

    const now = new Date();

    const [customOffers, comboOffers, coupons] = await Promise.all([
      filter === "combos" || filter === "coupons"
        ? []
        : prisma.offer.findMany({
            where: {
              isActive: true,
              startsAt: { lte: now },
              OR: [{ endsAt: null }, { endsAt: { gte: now } }],
            },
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
              categories: { select: { category: { select: { id: true, name: true, slug: true } } } },
              brands: { select: { brand: { select: { id: true, name: true, slug: true } } } },
            },
            orderBy: [{ priority: "desc" }, { startsAt: "desc" }],
            take: 50,
          }),
      filter === "custom" || filter === "coupons"
        ? []
        : prisma.comboOffer.findMany({
            where: {
              isActive: true,
              startsAt: { lte: now },
              OR: [{ endsAt: null }, { endsAt: { gte: now } }],
              items: {
                every: {
                  product: { status: "PUBLISHED", isDeleted: false },
                },
              },
            },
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
                      minPricePaise: true,
                      images: { take: 1, select: { publicId: true } },
                    },
                  },
                },
              },
            },
            orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
            take: 50,
          }),
      filter === "combos" || filter === "custom"
        ? []
        : prisma.coupon.findMany({
            where: {
              isActive: true,
              startsAt: { lte: now },
              OR: [{ endsAt: null }, { endsAt: { gte: now } }],
            },
            select: {
              id: true,
              code: true,
              description: true,
              discountType: true,
              valuePercent: true,
              valuePaise: true,
              maxDiscountPaise: true,
              minCartPaise: true,
              startsAt: true,
              endsAt: true,
            },
            orderBy: [{ createdAt: "desc" }],
            take: 50,
          }),
    ]);

    return apiSuccess({
      customOffers,
      comboOffers,
      coupons,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

