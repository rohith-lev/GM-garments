import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError } from "@/lib/utils/api";
import { writeAuditLog } from "@/lib/admin/audit";
import { NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const { id } = await params;

    const source = await prisma.product.findUnique({
      where: { id },
      include: {
        variants: { include: { inventory: true } },
        images: true,
        tags: true,
      },
    });

    if (!source) throw new NotFoundError("Source product not found.");

    const suffix = Date.now().toString(36);
    const newSlug = `${source.slug}-copy-${suffix}`;
    const newName = `${source.name} (Copy)`;

    const duplicated = await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          name: newName,
          slug: newSlug,
          categoryId: source.categoryId,
          brandId: source.brandId,
          description: source.description,
          highlights: source.highlights,
          specifications: source.specifications ?? undefined,
          hsnCode: source.hsnCode,
          gstRate: source.gstRate,
          countryOfOrigin: source.countryOfOrigin,
          status: "DRAFT",
          minPricePaise: source.minPricePaise,
          maxPricePaise: source.maxPricePaise,
          maxMrpPaise: source.maxMrpPaise,
          inStock: source.inStock,
          totalStock: source.totalStock,
          tags: {
            create: source.tags.map((t) => ({ tagId: t.tagId })),
          },
        },
      });

      // Duplicate variants
      for (const variant of source.variants) {
        const newSku = `${variant.sku}-CP-${suffix}`.slice(0, 64);
        const createdVariant = await tx.productVariant.create({
          data: {
            productId: product.id,
            sku: newSku,
            size: variant.size,
            sizeOrder: variant.sizeOrder,
            colorName: variant.colorName,
            colorHex: variant.colorHex,
            pricePaise: variant.pricePaise,
            mrpPaise: variant.mrpPaise,
            isActive: variant.isActive,
            position: variant.position,
            weightGrams: variant.weightGrams,
          },
        });

        if (variant.inventory) {
          await tx.inventory.create({
            data: {
              variantId: createdVariant.id,
              onHand: variant.inventory.onHand,
              lowStockThreshold: variant.inventory.lowStockThreshold,
            },
          });
        }
      }

      // Duplicate images
      for (const img of source.images) {
        await tx.productImage.create({
          data: {
            productId: product.id,
            publicId: img.publicId,
            format: img.format,
            width: img.width,
            height: img.height,
            data: img.data,
            mimeType: img.mimeType,
            altText: img.altText,
            position: img.position,
            isPrimary: img.isPrimary,
          },
        });
      }

      return product;
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "product.duplicate",
      entityType: "Product",
      entityId: duplicated.id,
      after: { originalId: id, newId: duplicated.id, slug: duplicated.slug },
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({ id: duplicated.id, slug: duplicated.slug, product: duplicated }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
