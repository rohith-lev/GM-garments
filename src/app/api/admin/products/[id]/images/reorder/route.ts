import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { writeAuditLog } from "@/lib/admin/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reorderSchema = z.object({
  imageIds: z.array(z.string().trim().min(1)).min(1),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const { id: productId } = await params;
    const body = await readJson(request);
    const parsed = reorderSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const { imageIds } = parsed.data;

    await prisma.$transaction(
      imageIds.map((imgId, idx) =>
        prisma.productImage.update({
          where: { id: imgId, productId },
          data: {
            position: idx,
            isPrimary: idx === 0,
          },
        }),
      ),
    );

    await writeAuditLog({
      actorId: actor.id,
      action: "product.images.reorder",
      entityType: "ProductImage",
      entityId: productId,
      after: { imageIds } as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({ reordered: true });
  } catch (error) {
    return handleApiError(error);
  }
}

