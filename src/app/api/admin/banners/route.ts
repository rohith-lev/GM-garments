import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { bannerCreateSchema } from "@/lib/validation/offers";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { writeAuditLog } from "@/lib/admin/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "offers.view");
    const { searchParams } = request.nextUrl;
    const placement = searchParams.get("placement");
    const isActive = searchParams.get("isActive");

    const where: any = {};
    if (placement) where.placement = placement;
    if (isActive !== null && isActive !== undefined && isActive !== "") {
      where.isActive = isActive === "true";
    }

    const banners = await prisma.banner.findMany({
      where,
      orderBy: [{ priority: "desc" }, { position: "asc" }, { createdAt: "desc" }],
    });

    return apiSuccess({ banners });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "offers.manage");
    const body = await readJson(request);
    const parsed = bannerCreateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const banner = await prisma.banner.create({
      data: {
        title: parsed.data.title,
        placement: parsed.data.placement,
        desktopImagePublicId: parsed.data.desktopImagePublicId,
        mobileImagePublicId: parsed.data.mobileImagePublicId,
        altText: parsed.data.altText,
        linkType: parsed.data.linkType,
        linkUrl: parsed.data.linkUrl,
        startsAt: parsed.data.startsAt,
        endsAt: parsed.data.endsAt,
        priority: parsed.data.priority,
        isActive: parsed.data.isActive,
        createdById: actor.id,
      },
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "banner.create",
      entityType: "Banner",
      entityId: banner.id,
      after: banner as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    try {
      revalidatePath("/");
      revalidatePath("/admin/banners");
    } catch {}

    return apiSuccess({ banner }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

