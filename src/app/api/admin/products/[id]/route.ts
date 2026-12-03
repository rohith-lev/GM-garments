import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";

import { requireAdminActor } from "@/lib/admin/actor";
import { deleteProduct, getAdminProduct, updateProduct } from "@/lib/catalog/admin";
import { assertSameOrigin } from "@/lib/security/origin";
import { productUpdateSchema } from "@/lib/validation/catalog";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  try {
    await requireAdminActor(request, "products.view");
    const { id } = await params;
    const product = await getAdminProduct(id);
    if (!product) throw new NotFoundError("Product not found.");
    return apiSuccess(product);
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
    const parsed = productUpdateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const product = await updateProduct(id, parsed.data, actor);
    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${id}`);
    revalidatePath(`/products/${product.slug}`);
    revalidatePath("/products");
    revalidatePath("/");
    return apiSuccess({ id: product.id, slug: product.slug });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const { id } = await params;
    await deleteProduct(id, actor);
    revalidatePath("/admin/products");
    revalidatePath("/products");
    revalidatePath("/");
    return apiSuccess({ deleted: true });
  } catch (error) {
    return handleApiError(error);
  }
}
