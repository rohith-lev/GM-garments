import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { couponUpdateSchema } from "@/lib/validation/offers";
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
    const coupon = await prisma.coupon.findUnique({ where: { id } });
    if (!coupon) throw new NotFoundError("Coupon not found.");
    return apiSuccess({ coupon });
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
    const parsed = couponUpdateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const existing = await prisma.coupon.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Coupon not found.");

    const updated = await prisma.coupon.update({
      where: { id },
      data: parsed.data,
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "coupon.update",
      entityType: "Coupon",
      entityId: id,
      before: existing as any,
      after: updated as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({ coupon: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "offers.manage");
    const { id } = await params;

    const existing = await prisma.coupon.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Coupon not found.");

    await prisma.coupon.delete({ where: { id } });

    await writeAuditLog({
      actorId: actor.id,
      action: "coupon.delete",
      entityType: "Coupon",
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

