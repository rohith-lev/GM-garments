import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { writeAuditLog } from "@/lib/admin/audit";
import { categoryCirclesService } from "@/lib/catalog/category-circles-service";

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
    const actor = await requireAdminActor(request, "catalog.manage");
    const body = await readJson(request);
    const parsed = reorderSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    await categoryCirclesService.reorder(parsed.data.items);

    await writeAuditLog({
      actorId: actor.id,
      action: "categoryCircle.reorder" as any,
      entityType: "CategoryCircle",
      after: parsed.data.items as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    try {
      revalidatePath("/");
      revalidatePath("/admin/category-circles");
    } catch {}

    return apiSuccess({ reordered: true });
  } catch (error) {
    return handleApiError(error);
  }
}
