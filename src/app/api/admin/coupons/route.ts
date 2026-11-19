import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { couponCreateSchema } from "@/lib/validation/offers";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { writeAuditLog } from "@/lib/admin/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "offers.view");
    const { searchParams } = request.nextUrl;
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const perPage = Math.min(100, Math.max(1, parseInt(searchParams.get("perPage") || "20", 10)));
    const q = searchParams.get("q")?.trim();

    const where: any = {};
    if (q) {
      where.OR = [
        { code: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    const [total, coupons] = await Promise.all([
      prisma.coupon.count({ where }),
      prisma.coupon.findMany({
        where,
        orderBy: [{ createdAt: "desc" }],
        skip: (page - 1) * perPage,
        take: perPage,
      }),
    ]);

    const now = new Date();
    const items = coupons.map((c) => ({
      ...c,
      isExpired: c.endsAt ? c.endsAt < now : false,
      isExhausted: c.maxUses ? c.usedCount >= c.maxUses : false,
    }));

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
    const parsed = couponCreateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const coupon = await prisma.coupon.create({
      data: parsed.data,
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "coupon.create",
      entityType: "Coupon",
      entityId: coupon.id,
      after: coupon as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({ coupon }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

