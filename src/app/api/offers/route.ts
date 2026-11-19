import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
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
              endsAt: { gte: now },
            },
            include: {
              categories: { select: { category: { select: { id: true, name: true, slug: true } } } },
              brands: { select: { brand: { select: { id: true, name: true, slug: true } } } },
            },
            orderBy: [{ priority: "desc" }, { startsAt: "desc" }],
          }),
      filter === "custom" || filter === "coupons"
        ? []
        : prisma.comboOffer.findMany({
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
                      minPricePaise: true,
                      images: { take: 1, select: { publicId: true } },
                    },
                  },
                },
              },
            },
            orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
          }),
      filter === "combos" || filter === "custom"
        ? []
        : prisma.coupon.findMany({
            where: {
              isActive: true,
              startsAt: { lte: now },
              OR: [{ endsAt: null }, { endsAt: { gte: now } }],
            },
            orderBy: [{ createdAt: "desc" }],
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

