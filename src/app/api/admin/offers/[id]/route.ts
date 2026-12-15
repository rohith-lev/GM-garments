import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { offerUpdateSchema } from "@/lib/validation/offers";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { serializeAdminOfferById } from "@/lib/offers/admin-serializers";
import { writeAuditLog } from "@/lib/admin/audit";
import { NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    await requireAdminActor(request, "offers.view");
    const { id } = await params;
    const offer = await prisma.offer.findUnique({
      where: { id },
      include: {
        categories: { select: { category: true } },
        brands: { select: { brand: true } },
        tags: { select: { tag: true } },
        products: { select: { product: true } },
      },
    });

    if (!offer) throw new NotFoundError("Offer not found.");
    return apiSuccess({ offer });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "offers.manage");
    const { id } = await params;
    const body = await readJson(request);
    const parsed = offerUpdateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const existing = await prisma.offer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Offer not found.");

    const {
      categoryIds,
      brandIds,
      tagSlugs,
      productIds,
      bannerImagePublicId,
      promoteToBanner,
      bannerDesktopImage,
      bannerMobileImage,
      stackableWithCoupons,
      ...directFields
    } = parsed.data;

    let finalBannerImg = bannerDesktopImage || bannerImagePublicId;

    const updated = await prisma.$transaction(async (tx) => {
      if (categoryIds) {
        await tx.offerCategory.deleteMany({ where: { offerId: id } });
        if (categoryIds.length) {
          await tx.offerCategory.createMany({
            data: categoryIds.map((categoryId) => ({ offerId: id, categoryId })),
          });
        }
      }

      if (brandIds) {
        await tx.offerBrand.deleteMany({ where: { offerId: id } });
        if (brandIds.length) {
          await tx.offerBrand.createMany({
            data: brandIds.map((brandId) => ({ offerId: id, brandId })),
          });
        }
      }

      if (productIds) {
        await tx.offerProduct.deleteMany({ where: { offerId: id } });
        if (productIds.length) {
          await tx.offerProduct.createMany({
            data: productIds.map((productId) => ({ offerId: id, productId })),
          });
        }
      }

      return tx.offer.update({
        where: { id },
        data: {
          ...directFields,
          ...(finalBannerImg !== undefined ? { desktopImagePublicId: finalBannerImg } : {}),
          ...(stackableWithCoupons !== undefined ? { stackable: stackableWithCoupons } : {}),
        },
      });
    });

    // Sync Hero Banner
    const targetLinkUrl = `/offers/${updated.slug}`;
    const existingBanner = await prisma.banner.findFirst({
      where: { linkUrl: targetLinkUrl, placement: "HOME_HERO" },
    });

    if (promoteToBanner === true) {
      if (existingBanner) {
        await prisma.banner.update({
          where: { id: existingBanner.id },
          data: {
            title: updated.title,
            isActive: updated.isActive,
            startsAt: updated.startsAt,
            endsAt: updated.endsAt,
            ...(finalBannerImg ? { desktopImagePublicId: finalBannerImg } : {}),
            ...(bannerMobileImage ? { mobileImagePublicId: bannerMobileImage } : {}),
          },
        });
      } else {
        await prisma.banner.create({
          data: {
            title: updated.title,
            placement: "HOME_HERO",
            desktopImagePublicId: finalBannerImg || "/brand/gm-official-lockup.png",
            mobileImagePublicId: bannerMobileImage || finalBannerImg || "/brand/gm-official-lockup.png",
            altText: `${updated.title} - Promotional Offer`,
            linkType: "offer",
            linkUrl: targetLinkUrl,
            startsAt: updated.startsAt,
            endsAt: updated.endsAt,
            isActive: updated.isActive,
            priority: updated.priority + 10,
            createdById: actor.id,
          },
        });
      }
    } else if (promoteToBanner === false && existingBanner) {
      await prisma.banner.update({
        where: { id: existingBanner.id },
        data: { isActive: false },
      });
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "offer.update",
      entityType: "Offer",
      entityId: id,
      before: existing as any,
      after: updated as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    const serialized = await serializeAdminOfferById(id);
    return apiSuccess({ offer: serialized });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "offers.manage");
    const { id } = await params;

    const existing = await prisma.offer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Offer not found.");

    await prisma.offer.delete({ where: { id } });

    await writeAuditLog({
      actorId: actor.id,
      action: "offer.delete",
      entityType: "Offer",
      entityId: id,
      before: existing as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}

