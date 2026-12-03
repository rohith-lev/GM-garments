import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { bannerUpdateSchema } from "@/lib/validation/offers";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { writeAuditLog } from "@/lib/admin/audit";
import { NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    await requireAdminActor(request, "offers.view");
    const { id } = await params;
    const banner = await prisma.banner.findUnique({ where: { id } });
    if (!banner) throw new NotFoundError("Banner not found.");
    return apiSuccess({ banner });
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
    const parsed = bannerUpdateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const existing = await prisma.banner.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Banner not found.");

    const updated = await prisma.banner.update({
      where: { id },
      data: parsed.data,
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "banner.update",
      entityType: "Banner",
      entityId: id,
      before: existing as any,
      after: updated as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    try {
      revalidatePath("/");
      revalidatePath("/admin/banners");
    } catch {}

    return apiSuccess({ banner: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "offers.manage");
    const { id } = await params;

    const existing = await prisma.banner.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Banner not found.");

    await prisma.banner.delete({ where: { id } });

    await writeAuditLog({
      actorId: actor.id,
      action: "banner.delete",
      entityType: "Banner",
      entityId: id,
      before: existing as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    try {
      revalidatePath("/");
      revalidatePath("/admin/banners");
    } catch {}

    return apiSuccess({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}

