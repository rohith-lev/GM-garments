import type { NextRequest } from "next/server";

import { requireAdminActor } from "@/lib/admin/actor";
import { adjustInventory } from "@/lib/catalog/admin";
import { assertSameOrigin } from "@/lib/security/origin";
import { inventoryAdjustSchema } from "@/lib/validation/catalog";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "inventory.manage");
    const { id } = await params;
    const body = await readJson(request);
    const parsed = inventoryAdjustSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const result = await adjustInventory(id, parsed.data, actor);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
