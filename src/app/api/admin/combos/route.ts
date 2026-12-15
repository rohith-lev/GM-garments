import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { comboCreateSchema } from "@/lib/validation/offers";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { parsePagination } from "@/lib/utils/pagination";
import { serializeAdminComboById } from "@/lib/offers/admin-serializers";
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
    const status = searchParams.get("status");

    const now = new Date();
    const where: any = {};

    if (q) {
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
      ];
    }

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

    const [total, combos] = await Promise.all([
      prisma.comboOffer.count({ where }),
      prisma.comboOffer.findMany({
        where,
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
                  images: { take: 1, select: { publicId: true } },
                },
              },
              variant: {
                select: {
                  id: true,
                  sku: true,
                  size: true,
                  colorName: true,
                  pricePaise: true,
                  inventory: { select: { onHand: true } },
                },
              },
            },
          },
        },
        orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
        skip: (page - 1) * perPage,
        take: perPage,
      }),
    ]);

    const items = combos.map((combo) => {
      let computedStatus = "INACTIVE";
      if (combo.isActive) {
        if (combo.startsAt > now) computedStatus = "SCHEDULED";
        else if (combo.endsAt && combo.endsAt < now) computedStatus = "EXPIRED";
        else computedStatus = "LIVE";
      }

      // Check stock availability across bundle items
      let minStock = Infinity;
      for (const item of combo.items) {
        const stock = item.variant?.inventory?.onHand ?? 0;
        const possible = Math.floor(stock / item.quantity);
        if (possible < minStock) minStock = possible;
      }
      const isAvailable = minStock > 0 && minStock !== Infinity;

      return {
        ...combo,
        computedStatus,
        isAvailable,
        availableBundles: isAvailable ? minStock : 0,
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
    const parsed = comboCreateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const slug =
      parsed.data.slug ||
      parsed.data.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") +
        "-" +
        Date.now().toString(36);

    let bannerImage = parsed.data.bannerDesktopImage || parsed.data.imagePublicId;

    if (parsed.data.promoteToBanner && !bannerImage) {
      let discountStr = "COMBO BUNDLE DEAL";
      if (parsed.data.discountPercent) {
        discountStr = `BUNDLE SAVINGS: ${parsed.data.discountPercent}% OFF`;
      } else if (parsed.data.comboPricePaise) {
        discountStr = `SPECIAL COMBO ₹${Math.round(parsed.data.comboPricePaise / 100)}`;
      }

      try {
        bannerImage = await generateOfferBanner({
          title: parsed.data.title,
          discount: discountStr,
          subtitle: parsed.data.description || "Direct Tirupur Surplus Wholesale & Retail Prices",
          slug,
        });
      } catch (err) {
        console.error("Auto-generate combo banner failed:", err);
      }
    }

    const combo = await prisma.comboOffer.create({
      data: {
        title: parsed.data.title,
        slug,
        description: parsed.data.description,
        imagePublicId: bannerImage || parsed.data.imagePublicId,
        comboPricePaise: parsed.data.comboPricePaise,
        discountPercent: parsed.data.discountPercent,
        startsAt: parsed.data.startsAt,
        endsAt: parsed.data.endsAt,
        priority: parsed.data.priority,
        isActive: parsed.data.isActive,
        createdById: actor.id,
        items: {
          create: parsed.data.items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId ?? null,
            quantity: item.quantity,
          })),
        },
      },
      include: {
        items: true,
      },
    });

    if (parsed.data.promoteToBanner && bannerImage) {
      await prisma.banner.create({
        data: {
          title: combo.title,
          placement: "HOME_HERO",
          desktopImagePublicId: bannerImage,
          mobileImagePublicId: parsed.data.bannerMobileImage || bannerImage,
          altText: `${combo.title} - Exclusive Combo Deal`,
          linkType: "offer",
          linkUrl: `/offers/${combo.slug}`,
          startsAt: combo.startsAt,
          endsAt: combo.endsAt,
          isActive: combo.isActive,
          priority: combo.priority + 10,
          createdById: actor.id,
        },
      });
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "combo.create",
      entityType: "ComboOffer",
      entityId: combo.id,
      after: combo as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    const serialized = await serializeAdminComboById(combo.id);
    return apiSuccess({ combo: serialized }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

