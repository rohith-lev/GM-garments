import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { categoryCircleUpdateSchema } from "@/lib/validation/category-circles";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { writeAuditLog } from "@/lib/admin/audit";
import { NotFoundError } from "@/lib/utils/errors";
import { categoryCirclesService } from "@/lib/catalog/category-circles-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    await requireAdminActor(request, "catalog.manage");
    const { id } = await params;
    const circle = await categoryCirclesService.findUnique(id);
    if (!circle) throw new NotFoundError("Category circle not found.");
    return apiSuccess({ circle });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const { id } = await params;
    const body = await readJson(request);
    const parsed = categoryCircleUpdateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const existing = await categoryCirclesService.findUnique(id);
    if (!existing) throw new NotFoundError("Category circle not found.");

    const updated = await categoryCirclesService.update(id, parsed.data);

    await writeAuditLog({
      actorId: actor.id,
      action: "categoryCircle.update" as any,
      entityType: "CategoryCircle",
      entityId: id,
      before: existing as any,
      after: updated as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    try {
      revalidatePath("/");
      revalidatePath("/admin/category-circles");
    } catch {}

    return apiSuccess({ circle: updated });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const { id } = await params;

    const existing = await categoryCirclesService.findUnique(id);
    if (!existing) throw new NotFoundError("Category circle not found.");

    await categoryCirclesService.delete(id);

    await writeAuditLog({
      actorId: actor.id,
      action: "categoryCircle.delete" as any,
      entityType: "CategoryCircle",
      entityId: id,
      before: existing as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    try {
      revalidatePath("/");
      revalidatePath("/admin/category-circles");
    } catch {}

    return apiSuccess({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
