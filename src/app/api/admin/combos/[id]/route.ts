import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { comboUpdateSchema } from "@/lib/validation/offers";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { serializeAdminComboById } from "@/lib/offers/admin-serializers";
import { writeAuditLog } from "@/lib/admin/audit";
import { NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    await requireAdminActor(request, "offers.view");
    const { id } = await params;
    const combo = await prisma.comboOffer.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            product: true,
            variant: true,
          },
        },
      },
    });

    if (!combo) throw new NotFoundError("Combo offer not found.");
    return apiSuccess({ combo });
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
    const parsed = comboUpdateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const existing = await prisma.comboOffer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Combo offer not found.");

    const {
      items,
      promoteToBanner,
      bannerDesktopImage,
      ...directFields
    } = parsed.data as typeof parsed.data & {
      bannerDesktopImage?: string | null;
    };

    const updated = await prisma.$transaction(async (tx) => {
      if (items) {
        await tx.comboItem.deleteMany({ where: { comboOfferId: id } });
        await tx.comboItem.createMany({
          data: items.map((item) => ({
            comboOfferId: id,
            productId: item.productId,
            variantId: item.variantId ?? null,
            quantity: item.quantity,
          })),
        });
      }

      return tx.comboOffer.update({
        where: { id },
        data: {
          ...directFields,
          ...(bannerDesktopImage ? { imagePublicId: bannerDesktopImage } : {}),
        },
      });
    });

    // Sync Hero Banner if promoteToBanner was toggled
    const targetLinkUrl = `/offers/${updated.slug}`;
    const existingBanner = await prisma.banner.findFirst({
      where: { linkUrl: targetLinkUrl, placement: "HOME_HERO" },
    });

    if (promoteToBanner === true) {
      const img = bannerDesktopImage || updated.imagePublicId || "/brand/gm-official-lockup.png";
      if (existingBanner) {
        await prisma.banner.update({
          where: { id: existingBanner.id },
          data: {
            title: updated.title,
            isActive: updated.isActive,
            startsAt: updated.startsAt,
            endsAt: updated.endsAt,
            ...(bannerDesktopImage ? { desktopImagePublicId: bannerDesktopImage, mobileImagePublicId: bannerDesktopImage } : {}),
          },
        });
      } else {
        await prisma.banner.create({
          data: {
            title: updated.title,
            placement: "HOME_HERO",
            desktopImagePublicId: img,
            mobileImagePublicId: img,
            altText: `${updated.title} - Exclusive Combo Deal`,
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
      action: "combo.update",
      entityType: "ComboOffer",
      entityId: id,
      before: existing as any,
      after: updated as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    const serialized = await serializeAdminComboById(id);
    return apiSuccess({ combo: serialized });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "offers.manage");
    const { id } = await params;

    const existing = await prisma.comboOffer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Combo offer not found.");

    await prisma.comboOffer.delete({ where: { id } });

    await writeAuditLog({
      actorId: actor.id,
      action: "combo.delete",
      entityType: "ComboOffer",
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

