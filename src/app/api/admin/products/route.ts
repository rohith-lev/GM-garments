import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";

import { requireAdminActor } from "@/lib/admin/actor";
import { createProduct, listAdminProducts } from "@/lib/catalog/admin";
import { assertSameOrigin } from "@/lib/security/origin";
import { adminProductListQuerySchema, productCreateSchema } from "@/lib/validation/catalog";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "products.view");

    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const parsed = adminProductListQuerySchema.safeParse(params);
    if (!parsed.success) return handleApiError(parsed.error);

    const result = await listAdminProducts(parsed.data);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const body = await readJson(request);
    const parsed = productCreateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const product = await createProduct(parsed.data, actor);
    revalidatePath("/admin/products");
    revalidatePath("/products");
    revalidatePath("/");
    return apiSuccess({ id: product.id, slug: product.slug, status: product.status }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
