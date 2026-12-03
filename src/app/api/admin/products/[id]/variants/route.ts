import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";

import { requireAdminActor } from "@/lib/admin/actor";
import { createVariant } from "@/lib/catalog/admin";
import { assertSameOrigin } from "@/lib/security/origin";
import { variantCreateSchema } from "@/lib/validation/catalog";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const { id } = await params;
    const body = await readJson(request);
    const parsed = variantCreateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const variant = await createVariant(id, parsed.data, actor);
    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${id}`);
    revalidatePath("/products");
    revalidatePath("/");
    return apiSuccess({ id: variant.id, sku: variant.sku }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
