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

const createSectionSchema = z.object({
  name: z.string().trim().min(2, "Enter section name.").max(80),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Code must be at least 2 characters.")
    .max(24)
    .regex(/^[A-Z0-9_-]+$/, "Code may only contain uppercase letters, numbers, underscores, and hyphens."),
  floor: z.string().trim().max(40).optional().nullable(),
  isActive: z.boolean().default(true),
});

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "sections.manage");
    const sections = await prisma.storeSection.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: { select: { terminals: true, variants: true, orders: true } },
      },
    });
    return apiSuccess({ sections });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "sections.manage");

    const body = await readJson(request);
    const parsed = createSectionSchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    let section;
    try {
      section = await prisma.storeSection.create({
        data: {
          name: parsed.data.name,
          code: parsed.data.code,
          floor: parsed.data.floor || null,
          isActive: parsed.data.isActive,
        },
        include: {
          _count: { select: { terminals: true, variants: true, orders: true } },
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new AppError(409, "CONFLICT", `Section code "${parsed.data.code}" already exists.`);
      }
      throw err;
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "pos.section.created",
      entityType: "StoreSection",
      entityId: section.id,
      after: { name: section.name, code: section.code } as Prisma.InputJsonValue,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({ section }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
