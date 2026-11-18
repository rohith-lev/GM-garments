import type { NextRequest } from "next/server";

import { requireAdminActor } from "@/lib/admin/actor";
import { addProductImage } from "@/lib/catalog/admin";
import { assertSameOrigin } from "@/lib/security/origin";
import { productImageInputSchema } from "@/lib/validation/catalog";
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
    const parsed = productImageInputSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const image = await addProductImage(id, parsed.data, actor);
    return apiSuccess(
      { id: image.id, publicId: image.publicId, isPrimary: image.isPrimary },
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
