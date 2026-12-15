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

const updateTerminalSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(24)
    .regex(/^[A-Z0-9_-]+$/)
    .optional(),
  defaultSectionId: z.string().trim().optional().nullable(),
  invoicePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(12)
    .regex(/^[A-Z0-9-]+$/)
    .optional(),
  isActive: z.boolean().optional(),
});

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "sections.manage");
    const { id } = await params;

    const existing = await prisma.storeTerminal.findUnique({ where: { id } });
    if (!existing) throw new NotFoundError("Counter not found.");

    const body = await readJson(request);
    const parsed = updateTerminalSchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    let terminal;
    try {
      terminal = await prisma.storeTerminal.update({
        where: { id },
        data: {
          ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
          ...(parsed.data.code !== undefined ? { code: parsed.data.code } : {}),
          ...(parsed.data.defaultSectionId !== undefined
            ? { defaultSectionId: parsed.data.defaultSectionId || null }
            : {}),
          ...(parsed.data.invoicePrefix !== undefined
            ? { invoicePrefix: parsed.data.invoicePrefix }
            : {}),
          ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
        },
        include: {
          defaultSection: { select: { id: true, name: true, code: true } },
          _count: { select: { orders: true } },
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new AppError(409, "CONFLICT", "Counter code already exists.");
      }
      throw err;
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "pos.terminal.updated",
      entityType: "StoreTerminal",
      entityId: id,
      after: { name: terminal.name, code: terminal.code, isActive: terminal.isActive } as Prisma.InputJsonValue,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({ terminal });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "sections.manage");
    const { id } = await params;

    const existing = await prisma.storeTerminal.findUnique({
      where: { id },
      include: { _count: { select: { orders: true } } },
    });
    if (!existing) throw new NotFoundError("Counter not found.");

    if (existing._count.orders > 0) {
      const updated = await prisma.storeTerminal.update({
        where: { id },
        data: { isActive: false },
      });
      await writeAuditLog({
        actorId: actor.id,
        action: "pos.terminal.archived",
        entityType: "StoreTerminal",
        entityId: id,
        before: { name: existing.name, code: existing.code, isActive: existing.isActive } as Prisma.InputJsonValue,
        after: { isActive: false } as Prisma.InputJsonValue,
        ipHash: actor.ipHash,
        userAgent: actor.userAgent,
      });
      return apiSuccess({ terminal: updated, archived: true });
    }

    await prisma.storeTerminal.delete({ where: { id } });

    await writeAuditLog({
      actorId: actor.id,
      action: "pos.terminal.deleted",
      entityType: "StoreTerminal",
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
