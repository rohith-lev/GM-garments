import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { categoryCircleCreateSchema } from "@/lib/validation/category-circles";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { writeAuditLog } from "@/lib/admin/audit";
import { categoryCirclesService } from "@/lib/catalog/category-circles-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "catalog.manage");
    const { searchParams } = request.nextUrl;
    const isActive = searchParams.get("isActive");

    const where: any = {};
    if (isActive !== null && isActive !== undefined && isActive !== "") {
      where.isActive = isActive === "true";
    }

    let items = await categoryCirclesService.findMany(where);
    if (items.length === 0) {
      items = await categoryCirclesService.ensureDefaultSeed();
    }

    return apiSuccess({ items });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const body = await readJson(request);
    const parsed = categoryCircleCreateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const circle = await categoryCirclesService.create({
      name: parsed.data.name,
      href: parsed.data.href,
      imageUrl: parsed.data.imageUrl,
      subtitle: parsed.data.subtitle || null,
      badge: parsed.data.badge || null,
      isOffer: parsed.data.isOffer ?? false,
      priority: parsed.data.priority ?? 0,
      isActive: parsed.data.isActive ?? true,
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "categoryCircle.create" as any,
      entityType: "CategoryCircle",
      entityId: circle.id,
      after: circle as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    try {
      revalidatePath("/");
      revalidatePath("/admin/category-circles");
    } catch {}

    return apiSuccess({ circle }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
