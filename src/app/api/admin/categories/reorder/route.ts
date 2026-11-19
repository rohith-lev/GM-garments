import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { writeAuditLog } from "@/lib/admin/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const categoryReorderSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().trim().min(1),
      position: z.coerce.number().int(),
      parentId: z.string().trim().nullish(),
    }),
  ).min(1),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const body = await readJson(request);
    const parsed = categoryReorderSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    // Prevent cycles
    for (const item of parsed.data.items) {
      if (item.parentId && item.parentId === item.id) {
        return new Response(
          JSON.stringify({ ok: false, error: "A category cannot be its own parent" }),
          { status: 422 },
        );
      }
    }

    await prisma.$transaction(
      parsed.data.items.map((item) =>
        prisma.category.update({
          where: { id: item.id },
          data: {
            position: item.position,
            ...(item.parentId !== undefined ? { parentId: item.parentId ?? null } : {}),
          },
        }),
      ),
    );

    await writeAuditLog({
      actorId: actor.id,
      action: "category.reorder",
      entityType: "Category",
      after: parsed.data.items as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({ reordered: true });
  } catch (error) {
    return handleApiError(error);
  }
}

