import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";

import { requireAdminActor } from "@/lib/admin/actor";
import { deleteVariant, updateVariant } from "@/lib/catalog/admin";
import { assertSameOrigin } from "@/lib/security/origin";
import { variantUpdateSchema } from "@/lib/validation/catalog";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const { id } = await params;
    const body = await readJson(request);
    const parsed = variantUpdateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const variant = await updateVariant(id, parsed.data, actor);
    revalidatePath("/admin/products");
    revalidatePath("/products");
    revalidatePath("/");
    return apiSuccess({ id: variant.id, sku: variant.sku });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const { id } = await params;
    await deleteVariant(id, actor);
    revalidatePath("/admin/products");
    revalidatePath("/products");
    revalidatePath("/");
    return apiSuccess({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
