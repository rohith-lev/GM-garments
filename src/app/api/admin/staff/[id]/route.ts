import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { writeAuditLog } from "@/lib/admin/audit";
import { hashPassword } from "@/lib/auth/password";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError, NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateStaffSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(["STAFF", "MANAGER"]).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128).optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "roles.manage");
    const { id } = await params;

    const target = await prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });

    if (!target || target.role === "CUSTOMER") {
      throw new NotFoundError("Employee account not found.");
    }

    const body = await readJson(request);
    const parsed = updateStaffSchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    if (target.id === actor.id) {
      if (parsed.data.isActive === false) {
        throw new AppError(400, "SELF_LOCKOUT", "You cannot deactivate your own Owner account.");
      }
      if (parsed.data.role !== undefined && parsed.data.role !== target.role) {
        throw new AppError(400, "SELF_LOCKOUT", "You cannot demote your own Owner account.");
      }
    }

    if (target.role === "OWNER" && parsed.data.role !== undefined) {
      throw new AppError(400, "OWNER_PROTECTED", "Owner role cannot be downgraded here.");
    }

    const nextPasswordHash = parsed.data.password
      ? await hashPassword(parsed.data.password)
      : undefined;

    const updated = await prisma.user.update({
      where: { id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.role !== undefined ? { role: parsed.data.role } : {}),
        ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
        ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        overridePinHash: true,
        createdAt: true,
        _count: { select: { billedOrders: true } },
      },
    });

    // Revoke active admin sessions if account is deactivated or password changed
    if (parsed.data.isActive === false || nextPasswordHash) {
      await prisma.session.deleteMany({ where: { userId: id } });
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "staff.updated",
      entityType: "User",
      entityId: id,
      before: { role: target.role, isActive: target.isActive } as Prisma.InputJsonValue,
      after: {
        role: updated.role,
        isActive: updated.isActive,
        passwordReset: Boolean(nextPasswordHash),
      } as Prisma.InputJsonValue,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({
      employee: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        role: updated.role,
        isActive: updated.isActive,
        hasOverridePin: Boolean(updated.overridePinHash),
        billedOrdersCount: updated._count.billedOrders,
        createdAt: updated.createdAt.toISOString(),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
