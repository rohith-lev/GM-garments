import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { writeAuditLog } from "@/lib/admin/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reorderSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().trim().min(1),
      priority: z.coerce.number().int(),
    }),
  ).min(1),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "offers.manage");
    const body = await readJson(request);
    const parsed = reorderSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    await prisma.$transaction(
      parsed.data.items.map((item) =>
        prisma.banner.update({
          where: { id: item.id },
          data: { priority: item.priority },
        }),
      ),
    );

    await writeAuditLog({
      actorId: actor.id,
      action: "banner.reorder",
      entityType: "Banner",
      after: parsed.data.items as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    try {
      revalidatePath("/");
      revalidatePath("/admin/banners");
    } catch {}

    return apiSuccess({ reordered: true });
  } catch (error) {
    return handleApiError(error);
  }
}

