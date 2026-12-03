import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";

import { requireAdminActor } from "@/lib/admin/actor";
import { setProductStatus } from "@/lib/catalog/admin";
import { assertSameOrigin } from "@/lib/security/origin";
import { productStatusSchema } from "@/lib/validation/catalog";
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
    const parsed = productStatusSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const product = await setProductStatus(id, parsed.data.status, actor);
    revalidatePath("/admin/products");
    revalidatePath(`/admin/products/${id}`);
    revalidatePath("/products");
    revalidatePath("/");
    return apiSuccess({ id: product.id, status: product.status });
  } catch (error) {
    return handleApiError(error);
  }
}
