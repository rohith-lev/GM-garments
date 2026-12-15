import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { writeAuditLog } from "@/lib/admin/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError, NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const updateSectionSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(24)
    .regex(/^[A-Z0-9_-]+$/)
    .optional(),
  floor: z.string().trim().max(40).optional().nullable(),
  isActive: z.boolean().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "sections.manage");
    const { id } = await params;

    const existing = await prisma.storeSection.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Section not found.");

    const body = await readJson(request);
    const parsed = updateSectionSchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    let section;
    try {
      section = await prisma.storeSection.update({
        where: { id },
        data: {
          ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
          ...(parsed.data.code !== undefined ? { code: parsed.data.code } : {}),
          ...(parsed.data.floor !== undefined ? { floor: parsed.data.floor || null } : {}),
          ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
        },
        include: {
          _count: { select: { terminals: true, variants: true, orders: true } },
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new AppError(409, "CONFLICT", "Section code already exists.");
      }
      throw err;
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "pos.section.updated",
      entityType: "StoreSection",
      entityId: id,
      before: { name: existing.name, code: existing.code, isActive: existing.isActive } as Prisma.InputJsonValue,
      after: { name: section.name, code: section.code, isActive: section.isActive } as Prisma.InputJsonValue,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({ section });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "sections.manage");
    const { id } = await params;

    const existing = await prisma.storeSection.findUnique({
      where: { id },
      include: { _count: { select: { orders: true } } },
    });
    if (!existing) throw new NotFoundError("Section not found.");

    if (existing._count.orders > 0) {
      // Soft-deactivate if historical orders reference this section
      const updated = await prisma.storeSection.update({
        where: { id },
        data: { isActive: false },
      });
      await writeAuditLog({
        actorId: actor.id,
        action: "pos.section.archived",
        entityType: "StoreSection",
        entityId: id,
        before: { name: existing.name, code: existing.code, isActive: existing.isActive } as Prisma.InputJsonValue,
        after: { isActive: false } as Prisma.InputJsonValue,
        ipHash: actor.ipHash,
        userAgent: actor.userAgent,
      });
      return apiSuccess({ section: updated, archived: true });
    }

    await prisma.storeSection.delete({ where: { id } });

    await writeAuditLog({
      actorId: actor.id,
      action: "pos.section.deleted",
      entityType: "StoreSection",
      entityId: id,
      before: { name: existing.name, code: existing.code } as Prisma.InputJsonValue,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
