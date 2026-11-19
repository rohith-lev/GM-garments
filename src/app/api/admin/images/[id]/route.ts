import type { NextRequest } from "next/server";

import { requireAdminActor } from "@/lib/admin/actor";
import { destroyCloudinaryAsset } from "@/lib/catalog/media";
import { deleteProductImage, updateProductImage } from "@/lib/catalog/admin";
import { assertSameOrigin } from "@/lib/security/origin";
import { imageUpdateSchema } from "@/lib/validation/catalog";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const { id } = await params;
    const body = await readJson(request);
    const parsed = imageUpdateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const image = await updateProductImage(id, parsed.data, actor);
    return apiSuccess({ id: image.id, isPrimary: image.isPrimary, position: image.position });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const { id } = await params;

    const image = await deleteProductImage(id, actor);
    const assetRemoved = await destroyCloudinaryAsset(image.publicId);

    return apiSuccess({ deleted: true, assetRemoved });
  } catch (error) {
    return handleApiError(error);
  }
}
