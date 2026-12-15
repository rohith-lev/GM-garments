import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { writeAuditLog } from "@/lib/admin/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createTerminalSchema = z.object({
  name: z.string().trim().min(2, "Enter counter name.").max(80),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(24)
    .regex(/^[A-Z0-9_-]+$/, "Code may only contain uppercase letters, numbers, underscores, and hyphens."),
  defaultSectionId: z.string().trim().optional().nullable(),
  invoicePrefix: z
    .string()
    .trim()
    .toUpperCase()
    .min(2)
    .max(12)
    .regex(/^[A-Z0-9-]+$/, "Prefix may only contain letters, numbers, and hyphens.")
    .default("POS"),
  isActive: z.boolean().default(true),
});

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "sections.manage");
    const terminals = await prisma.storeTerminal.findMany({
      orderBy: { name: "asc" },
      include: {
        defaultSection: { select: { id: true, name: true, code: true } },
        _count: { select: { orders: true } },
      },
    });
    return apiSuccess({ terminals });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "sections.manage");

    const body = await readJson(request);
    const parsed = createTerminalSchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    let terminal;
    try {
      terminal = await prisma.storeTerminal.create({
        data: {
          name: parsed.data.name,
          code: parsed.data.code,
          defaultSectionId: parsed.data.defaultSectionId || null,
          invoicePrefix: parsed.data.invoicePrefix,
          isActive: parsed.data.isActive,
        },
        include: {
          defaultSection: { select: { id: true, name: true, code: true } },
          _count: { select: { orders: true } },
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new AppError(409, "CONFLICT", `Counter code "${parsed.data.code}" already exists.`);
      }
      throw err;
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "pos.terminal.created",
      entityType: "StoreTerminal",
      entityId: terminal.id,
      after: { name: terminal.name, code: terminal.code, invoicePrefix: terminal.invoicePrefix } as Prisma.InputJsonValue,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({ terminal }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
