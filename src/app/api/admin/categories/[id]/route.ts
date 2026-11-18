import type { NextRequest } from "next/server";

import { requireAdminActor } from "@/lib/admin/actor";
import { deleteCategory, updateCategory } from "@/lib/catalog/admin";
import { assertSameOrigin } from "@/lib/security/origin";
import { categoryUpdateSchema } from "@/lib/validation/catalog";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const { id } = await params;
    const body = await readJson(request);
    const parsed = categoryUpdateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const category = await updateCategory(id, parsed.data, actor);
    return apiSuccess({ id: category.id, slug: category.slug, path: category.path });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const { id } = await params;
    await deleteCategory(id, actor);
    return apiSuccess({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
