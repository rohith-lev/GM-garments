import type { NextRequest } from "next/server";

import { requireAdminActor } from "@/lib/admin/actor";
import { deleteBrand, updateBrand } from "@/lib/catalog/admin";
import { assertSameOrigin } from "@/lib/security/origin";
import { brandUpdateSchema } from "@/lib/validation/catalog";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const { id } = await params;
    const body = await readJson(request);
    const parsed = brandUpdateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const brand = await updateBrand(id, parsed.data, actor);
    return apiSuccess({ id: brand.id, slug: brand.slug });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const { id } = await params;
    await deleteBrand(id, actor);
    return apiSuccess({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
