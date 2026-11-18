import type { NextRequest } from "next/server";

import { requireAdminActor } from "@/lib/admin/actor";
import { destroyCloudinaryAsset } from "@/lib/catalog/media";
import { deleteProductImage } from "@/lib/catalog/admin";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";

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
