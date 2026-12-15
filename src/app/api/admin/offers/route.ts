import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { offerCreateSchema } from "@/lib/validation/offers";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { parsePagination } from "@/lib/utils/pagination";
import { serializeAdminOfferById } from "@/lib/offers/admin-serializers";
import { writeAuditLog } from "@/lib/admin/audit";
import { generateOfferBanner } from "@/lib/banners/generate-banner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "offers.view");
    const { searchParams } = request.nextUrl;
    const { page, perPage } = parsePagination(searchParams, { defaultPerPage: 20 });
    const q = searchParams.get("q")?.trim();
    const type = searchParams.get("type");
    const status = searchParams.get("status"); // LIVE | SCHEDULED | EXPIRED | INACTIVE

    const now = new Date();
    const where: any = {};

    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
      ];
    }

    if (type) where.type = type;

    if (status === "LIVE") {
      where.isActive = true;
      where.startsAt = { lte: now };
      where.endsAt = { gte: now };
    } else if (status === "SCHEDULED") {
      where.isActive = true;
      where.startsAt = { gt: now };
    } else if (status === "EXPIRED") {
      where.endsAt = { lt: now };
    } else if (status === "INACTIVE") {
      where.isActive = false;
    }

    const [total, offers] = await Promise.all([
      prisma.offer.count({ where }),
      prisma.offer.findMany({
        where,
        include: {
          categories: { select: { category: { select: { id: true, name: true, slug: true } } } },
          brands: { select: { brand: { select: { id: true, name: true, slug: true } } } },
          tags: { select: { tag: { select: { id: true, name: true, slug: true } } } },
          products: { select: { product: { select: { id: true, name: true, slug: true } } } },
        },
        orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * perPage,
        take: perPage,
      }),
    ]);

    // Check linked hero banners
    const offerSlugs = offers.map((o) => `/offers/${o.slug}`);
    const linkedBanners = await prisma.banner.findMany({
      where: { linkUrl: { in: offerSlugs }, placement: "HOME_HERO" },
      select: { linkUrl: true, isActive: true, desktopImagePublicId: true },
    });
    const bannerMap = new Map(linkedBanners.map((b) => [b.linkUrl, b]));

    // Format computed status
    const items = offers.map((offer) => {
      let computedStatus = "INACTIVE";
      if (offer.isActive) {
        if (offer.startsAt > now) computedStatus = "SCHEDULED";
        else if (offer.endsAt && offer.endsAt < now) computedStatus = "EXPIRED";
        else computedStatus = "LIVE";
      }

      const linked = bannerMap.get(`/offers/${offer.slug}`);

      return {
        ...offer,
        computedStatus,
        promotedBanner: linked
          ? {
              isActive: linked.isActive,
              imageUrl: linked.desktopImagePublicId,
            }
          : null,
      };
    });

    return apiSuccess({
      items,
      total,
      page,
      perPage,
      totalPages: Math.ceil(total / perPage),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "offers.manage");
    const body = await readJson(request);
    const parsed = offerCreateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const slug =
      parsed.data.slug ||
      parsed.data.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") +
        "-" +
        Date.now().toString(36);

    let bannerImage = parsed.data.bannerDesktopImage || parsed.data.bannerImagePublicId;

    // Auto-generate banner if requested or if promoteToBanner is checked without image
    if (parsed.data.promoteToBanner && !bannerImage) {
      let discountStr = "SPECIAL DISCOUNT";
      if (parsed.data.type === "PERCENT" && parsed.data.valuePercent) {
        discountStr = `FLAT ${parsed.data.valuePercent}% OFF`;
      } else if (parsed.data.type === "FLAT" && parsed.data.valuePaise) {
        discountStr = `FLAT ₹${Math.round(parsed.data.valuePaise / 100)} OFF`;
      } else if (parsed.data.type === "FREE_SHIPPING") {
        discountStr = "FREE EXPRESS DELIVERY";
      }

      try {
        bannerImage = await generateOfferBanner({
          title: parsed.data.title,
          discount: discountStr,
          subtitle: parsed.data.description || "Direct Tirupur Surplus Wholesale & Retail Prices",
          slug,
        });
      } catch (err) {
        console.error("Auto-generate banner failed:", err);
      }
    }

    const offer = await prisma.offer.create({
      data: {
        kind: "AUTOMATIC",
        type: parsed.data.type,
        title: parsed.data.title,
        slug,
        description: parsed.data.description,
        valuePercent: parsed.data.valuePercent,
        valuePaise: parsed.data.valuePaise,
        maxDiscountPaise: parsed.data.maxDiscountPaise,
        minCartPaise: parsed.data.minCartPaise,
        buyQuantity: parsed.data.buyQuantity,
        getQuantity: parsed.data.getQuantity,
        getPercentOff: parsed.data.getPercentOff,
        priority: parsed.data.priority,
        stackable: parsed.data.stackableWithCoupons,
        appliesToAll: parsed.data.appliesToAll,
        showCountdown: parsed.data.showCountdown,
        desktopImagePublicId: bannerImage,
        linkUrl: `/offers/${slug}`,
        startsAt: parsed.data.startsAt,
        endsAt: parsed.data.endsAt,
        isActive: parsed.data.isActive,
        createdById: actor.id,
        categories: {
          create: parsed.data.categoryIds.map((categoryId) => ({ categoryId })),
        },
        brands: {
          create: parsed.data.brandIds.map((brandId) => ({ brandId })),
        },
        tags: {
          create: parsed.data.tagSlugs.map((slug) => ({ tag: { connect: { slug } } })),
        },
        products: {
          create: parsed.data.productIds.map((productId) => ({ productId })),
        },
      },
      include: {
        categories: true,
        brands: true,
        tags: true,
        products: true,
      },
    });

    // If promoted to hero banner, create the Banner record
    if (parsed.data.promoteToBanner && bannerImage) {
      await prisma.banner.create({
        data: {
          title: offer.title,
          placement: "HOME_HERO",
          desktopImagePublicId: bannerImage,
          mobileImagePublicId: parsed.data.bannerMobileImage || bannerImage,
          altText: `${offer.title} - Exclusive Promotional Offer`,
          linkType: "offer",
          linkUrl: `/offers/${offer.slug}`,
          startsAt: offer.startsAt,
          endsAt: offer.endsAt,
          isActive: offer.isActive,
          priority: offer.priority + 10,
          createdById: actor.id,
        },
      });
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "offer.create",
      entityType: "Offer",
      entityId: offer.id,
      after: offer as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    const serialized = await serializeAdminOfferById(offer.id);
    return apiSuccess({ offer: serialized }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

