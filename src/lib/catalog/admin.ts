import "server-only";

import type { Prisma, ProductStatus } from "@prisma/client";
import { randomBytes } from "node:crypto";

import { prisma } from "@/lib/db";
import { writeAuditLog } from "@/lib/admin/audit";
import { recalculateProductMetrics } from "@/lib/catalog/aggregates";
import { imageUrl } from "@/lib/catalog/media";
import { slugify, uniqueSlug } from "@/lib/catalog/slug";
import { AppError, NotFoundError } from "@/lib/utils/errors";
import type {
  brandCreateSchema,
  brandUpdateSchema,
  categoryCreateSchema,
  categoryUpdateSchema,
  imageUpdateSchema,
  inventoryAdjustSchema,
  productCreateSchema,
  productImageInputSchema,
  productUpdateSchema,
  variantCreateSchema,
  variantUpdateSchema,
} from "@/lib/validation/catalog";
import type { z } from "zod";

type Actor = { id: string; ipHash?: string | null; userAgent?: string | null };

type CategoryInput = z.infer<typeof categoryCreateSchema>;
type CategoryPatch = z.infer<typeof categoryUpdateSchema>;
type BrandInput = z.infer<typeof brandCreateSchema>;
type BrandPatch = z.infer<typeof brandUpdateSchema>;
type ProductInput = z.infer<typeof productCreateSchema>;
type ProductPatch = z.infer<typeof productUpdateSchema>;
type VariantInput = z.infer<typeof variantCreateSchema>;
type VariantPatch = z.infer<typeof variantUpdateSchema>;
type InventoryInput = z.infer<typeof inventoryAdjustSchema>;
type ImageInput = z.infer<typeof productImageInputSchema>;
type ImagePatch = z.infer<typeof imageUpdateSchema>;

async function audit(actor: Actor, input: {
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: Prisma.InputJsonValue | null;
  after?: Prisma.InputJsonValue | null;
}) {
  await writeAuditLog({
    actorId: actor.id,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    before: input.before ?? null,
    after: input.after ?? null,
    ipHash: actor.ipHash,
    userAgent: actor.userAgent,
  });
}

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

async function computeCategoryPath(
  parentId: string | null,
  slug: string,
  tx: Prisma.TransactionClient,
): Promise<string> {
  const own = `/${slug}`;
  if (!parentId) return own;

  const parent = await tx.category.findUnique({
    where: { id: parentId },
    select: { path: true },
  });

  if (!parent) throw new AppError(422, "INVALID_PARENT", "The parent category does not exist.");
  return `${parent.path}${own}`;
}

export async function createCategory(input: CategoryInput, actor: Actor) {
  if (input.parentId) {
    const parent = await prisma.category.findUnique({ where: { id: input.parentId } });
    if (!parent) throw new AppError(422, "INVALID_PARENT", "The parent category does not exist.");
  }

  const slug = input.slug ?? (await uniqueSlug("category", input.name));

  const category = await prisma.$transaction(async (tx) => {
    const path = await computeCategoryPath(input.parentId ?? null, slug, tx);

    return tx.category.create({
      data: {
        name: input.name,
        slug,
        path,
        parentId: input.parentId ?? null,
        description: input.description ?? null,
        iconName: input.iconName ?? null,
        position: input.position,
        isActive: input.isActive,
        showInNav: input.showInNav,
        imagePublicId: input.imagePublicId ?? null,
        promoImagePublicId: input.promoImagePublicId ?? null,
        promoLinkUrl: input.promoLinkUrl ?? null,
        metaTitle: input.metaTitle ?? null,
        metaDescription: input.metaDescription ?? null,
      },
    });
  });

  await audit(actor, {
    action: "catalog.category.created",
    entityType: "Category",
    entityId: category.id,
    after: { name: category.name, slug: category.slug },
  });

  return category;
}

export async function updateCategory(id: string, input: CategoryPatch, actor: Actor) {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Category not found.");

  if (input.parentId && input.parentId === id) {
    throw new AppError(422, "INVALID_PARENT", "A category cannot be its own parent.");
  }

  const nextSlug = input.slug ?? existing.slug;
  const nextParentId = input.parentId === undefined ? existing.parentId : input.parentId ?? null;

  if (input.parentId && input.parentId !== existing.parentId) {
    const parent = await prisma.category.findUnique({ where: { id: input.parentId } });
    if (!parent) throw new AppError(422, "INVALID_PARENT", "The parent category does not exist.");
    if (parent.path.startsWith(`${existing.path}/`)) {
      throw new AppError(422, "INVALID_PARENT", "A category cannot move under its own child.");
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const nextPath = await computeCategoryPath(nextParentId, nextSlug, tx);

    const category = await tx.category.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        slug: nextSlug,
        path: nextPath,
        parentId: nextParentId,
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.iconName !== undefined ? { iconName: input.iconName } : {}),
        ...(input.position !== undefined ? { position: input.position } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.showInNav !== undefined ? { showInNav: input.showInNav } : {}),
        ...(input.imagePublicId !== undefined ? { imagePublicId: input.imagePublicId } : {}),
        ...(input.promoImagePublicId !== undefined
          ? { promoImagePublicId: input.promoImagePublicId }
          : {}),
        ...(input.promoLinkUrl !== undefined ? { promoLinkUrl: input.promoLinkUrl } : {}),
        ...(input.metaTitle !== undefined ? { metaTitle: input.metaTitle } : {}),
        ...(input.metaDescription !== undefined
          ? { metaDescription: input.metaDescription }
          : {}),
      },
    });

    if (nextPath !== existing.path) {
      const descendants = await tx.category.findMany({
        where: { path: { startsWith: `${existing.path}/` } },
        select: { id: true, path: true },
      });

      for (const descendant of descendants) {
        await tx.category.update({
          where: { id: descendant.id },
          data: { path: descendant.path.replace(existing.path, nextPath) },
        });
      }
    }

    return category;
  });

  await audit(actor, {
    action: "catalog.category.updated",
    entityType: "Category",
    entityId: id,
    before: { name: existing.name, slug: existing.slug, path: existing.path },
    after: { name: updated.name, slug: updated.slug, path: updated.path },
  });

  return updated;
}

export async function deleteCategory(id: string, actor: Actor, options: { hard?: boolean } = {}) {
  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          children: { where: { isDeleted: false } },
          products: { where: { isDeleted: false } },
        },
      },
    },
  });

  if (!category) throw new NotFoundError("Category not found.");

  if (category._count.children > 0) {
    throw new AppError(
      409,
      "CATEGORY_HAS_CHILDREN",
      "Cannot delete category: it still has active sub-categories. Move or delete them first.",
    );
  }

  if (category._count.products > 0) {
    throw new AppError(
      409,
      "CATEGORY_HAS_PRODUCTS",
      "Cannot delete category: it still contains active products. Reassign or delete them first.",
    );
  }

  if (options.hard) {
    await prisma.category.delete({ where: { id } });
  } else {
    await prisma.category.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        isActive: false,
      },
    });
  }

  await audit(actor, {
    action: "catalog.category.deleted",
    entityType: "Category",
    entityId: id,
    before: { name: category.name, slug: category.slug, isDeleted: false },
    after: { isDeleted: true },
  });
}

/* ------------------------------------------------------------------ */
/* Brands                                                              */
/* ------------------------------------------------------------------ */

export async function createBrand(input: BrandInput, actor: Actor) {
  const slug = input.slug ?? (await uniqueSlug("brand", input.name));

  const brand = await prisma.brand.create({
    data: {
      name: input.name,
      slug,
      description: input.description ?? null,
      logoPublicId: input.logoPublicId ?? null,
      position: input.position,
      isActive: input.isActive,
    },
  });

  await audit(actor, {
    action: "catalog.brand.created",
    entityType: "Brand",
    entityId: brand.id,
    after: { name: brand.name, slug: brand.slug },
  });

  return brand;
}

export async function updateBrand(id: string, input: BrandPatch, actor: Actor) {
  const existing = await prisma.brand.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Brand not found.");

  const brand = await prisma.brand.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.slug !== undefined ? { slug: input.slug } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.logoPublicId !== undefined ? { logoPublicId: input.logoPublicId } : {}),
      ...(input.position !== undefined ? { position: input.position } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });

  await audit(actor, {
    action: "catalog.brand.updated",
    entityType: "Brand",
    entityId: id,
    before: { name: existing.name, slug: existing.slug },
    after: { name: brand.name, slug: brand.slug },
  });

  return brand;
}

export async function deleteBrand(id: string, actor: Actor) {
  const brand = await prisma.brand.findUnique({
    where: { id },
    include: { _count: { select: { products: { where: { isDeleted: false } } } } },
  });

  if (!brand) throw new NotFoundError("Brand not found.");

  if (brand._count.products > 0) {
    throw new AppError(
      409,
      "BRAND_HAS_PRODUCTS",
      "Reassign the products using this brand before deleting it.",
    );
  }

  await prisma.brand.delete({ where: { id } });

  await audit(actor, {
    action: "catalog.brand.deleted",
    entityType: "Brand",
    entityId: id,
    before: { name: brand.name, slug: brand.slug },
  });
}

/* ------------------------------------------------------------------ */
/* Products                                                            */
/* ------------------------------------------------------------------ */

async function upsertTags(tx: Prisma.TransactionClient, names: string[]) {
  const unique = [...new Set(names.map((name) => name.trim()).filter(Boolean))];
  const ids: string[] = [];

  for (const name of unique) {
    const slug = slugify(name);
    const tag = await tx.tag.upsert({
      where: { slug },
      update: { name },
      create: { name, slug },
      select: { id: true },
    });
    ids.push(tag.id);
  }

  return ids;
}

async function buildSku(
  tx: Prisma.TransactionClient,
  productName: string,
  variant: { size?: string | null; colorName?: string | null },
): Promise<string> {
  const base = [productName, variant.colorName, variant.size]
    .filter(Boolean)
    .join("-")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const suffix = randomBytes(2).toString("hex").toUpperCase();
    const candidate = `${base || "SKU"}-${suffix}`;
    const exists = await tx.productVariant.findUnique({
      where: { sku: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }

  throw new AppError(500, "SKU_GENERATION_FAILED", "Could not allocate a unique SKU.");
}

export async function createProduct(input: ProductInput, actor: Actor) {
  const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
  if (!category) throw new AppError(422, "INVALID_CATEGORY", "Choose an existing category.");

  if (input.brandId) {
    const brand = await prisma.brand.findUnique({ where: { id: input.brandId } });
    if (!brand) throw new AppError(422, "INVALID_BRAND", "Choose an existing brand.");
  }

  const slug = input.slug ?? (await uniqueSlug("product", input.name));

  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.product.create({
      data: {
        name: input.name,
        slug,
        categoryId: input.categoryId,
        brandId: input.brandId ?? null,
        description: input.description ?? null,
        highlights: input.highlights,
        specifications: input.specifications,
        hsnCode: input.hsnCode ?? null,
        gstRate: input.gstRate,
        countryOfOrigin: input.countryOfOrigin,
        status: input.status,
        isFeatured: input.isFeatured,
        isTrending: input.isTrending,
        publishedAt: input.status === "PUBLISHED" ? new Date() : null,
      },
    });

    const tagIds = await upsertTags(tx, input.tags);
    if (tagIds.length > 0) {
      await tx.productTag.createMany({
        data: tagIds.map((tagId) => ({ productId: created.id, tagId })),
        skipDuplicates: true,
      });
    }

    for (const [index, variant] of input.variants.entries()) {
      const sku = variant.sku || (await buildSku(tx, input.name, variant));

      const createdVariant = await tx.productVariant.create({
        data: {
          productId: created.id,
          sku,
          barcode: variant.barcode ?? null,
          size: variant.size ?? null,
          sizeOrder: variant.sizeOrder,
          colorName: variant.colorName ?? null,
          colorHex: variant.colorHex ?? null,
          pricePaise: variant.pricePaise,
          mrpPaise: variant.mrpPaise,
          isActive: variant.isActive,
          position: variant.position || index,
          weightGrams: variant.weightGrams ?? null,
          rackLocation: variant.rackLocation ?? null,
          sectionId: variant.sectionId ?? null,
        },
      });

      await tx.inventory.create({
        data: {
          variantId: createdVariant.id,
          onHand: variant.onHand,
          lowStockThreshold: variant.lowStockThreshold,
        },
      });

      if (variant.onHand > 0) {
        await tx.stockMovement.create({
          data: {
            variantId: createdVariant.id,
            type: "PURCHASE",
            quantity: variant.onHand,
            referenceType: "ProductCreate",
            referenceId: created.id,
            note: "Opening stock",
            actorId: actor.id,
          },
        });
      }
    }

    await recalculateProductMetrics(created.id, tx);
    return created;
  });

  await audit(actor, {
    action: "catalog.product.created",
    entityType: "Product",
    entityId: product.id,
    after: { name: product.name, slug: product.slug, status: product.status },
  });

  return product;
}

export async function updateProduct(id: string, input: ProductPatch, actor: Actor) {
  const existing = await prisma.product.findUnique({
    where: { id },
    include: { tags: { include: { tag: true } } },
  });
  if (!existing) throw new NotFoundError("Product not found.");

  if (input.categoryId) {
    const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
    if (!category) throw new AppError(422, "INVALID_CATEGORY", "Choose an existing category.");
  }

  if (input.brandId) {
    const brand = await prisma.brand.findUnique({ where: { id: input.brandId } });
    if (!brand) throw new AppError(422, "INVALID_BRAND", "Choose an existing brand.");
  }

  const product = await prisma.$transaction(async (tx) => {
    const updated = await tx.product.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.categoryId !== undefined ? { categoryId: input.categoryId } : {}),
        ...(input.brandId !== undefined ? { brandId: input.brandId ?? null } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.highlights !== undefined ? { highlights: input.highlights } : {}),
        ...(input.specifications !== undefined ? { specifications: input.specifications } : {}),
        ...(input.hsnCode !== undefined ? { hsnCode: input.hsnCode } : {}),
        ...(input.gstRate !== undefined ? { gstRate: input.gstRate } : {}),
        ...(input.countryOfOrigin !== undefined
          ? { countryOfOrigin: input.countryOfOrigin }
          : {}),
        ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
        ...(input.isTrending !== undefined ? { isTrending: input.isTrending } : {}),
      },
    });

    if (input.tags) {
      const tagIds = await upsertTags(tx, input.tags);
      await tx.productTag.deleteMany({ where: { productId: id } });
      if (tagIds.length > 0) {
        await tx.productTag.createMany({
          data: tagIds.map((tagId) => ({ productId: id, tagId })),
          skipDuplicates: true,
        });
      }
    }

    await recalculateProductMetrics(id, tx);
    return updated;
  });

  await audit(actor, {
    action: "catalog.product.updated",
    entityType: "Product",
    entityId: id,
    before: { name: existing.name, slug: existing.slug },
    after: { name: product.name, slug: product.slug },
  });

  return product;
}

export async function setProductStatus(id: string, status: ProductStatus, actor: Actor) {
  const existing = await prisma.product.findUnique({
    where: { id },
    select: { id: true, status: true, publishedAt: true, name: true },
  });
  if (!existing) throw new NotFoundError("Product not found.");

  if (status === "PUBLISHED") {
    const variantCount = await prisma.productVariant.count({
      where: { productId: id, isActive: true },
    });
    if (variantCount === 0) {
      throw new AppError(
        422,
        "PRODUCT_NOT_READY",
        "Add at least one active variant before publishing.",
      );
    }
  }

  const product = await prisma.product.update({
    where: { id },
    data: {
      status,
      publishedAt:
        status === "PUBLISHED" ? existing.publishedAt ?? new Date() : existing.publishedAt,
    },
  });

  await audit(actor, {
    action: "catalog.product.status_changed",
    entityType: "Product",
    entityId: id,
    before: { status: existing.status },
    after: { status },
  });

  return product;
}

export async function deleteProduct(id: string, actor: Actor, options: { hard?: boolean } = {}) {
  const product = await prisma.product.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      _count: { select: { orderItems: true, wishlist: true } },
    },
  });

  if (!product) throw new NotFoundError("Product not found.");

  if (options.hard) {
    if (product._count.orderItems > 0) {
      throw new AppError(
        409,
        "PRODUCT_HAS_ORDERS",
        "This product appears in past orders. Soft delete or archive it instead.",
      );
    }
    await prisma.$transaction(async (tx) => {
      await tx.product.delete({ where: { id } });
    });
  } else {
    await prisma.product.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        status: "ARCHIVED",
      },
    });
  }

  await audit(actor, {
    action: "catalog.product.deleted",
    entityType: "Product",
    entityId: id,
    before: { name: product.name, slug: product.slug, isDeleted: false },
    after: { isDeleted: true },
  });
}

/* ------------------------------------------------------------------ */
/* Variants and inventory                                              */
/* ------------------------------------------------------------------ */

export async function createVariant(productId: string, input: VariantInput, actor: Actor) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, name: true },
  });
  if (!product) throw new NotFoundError("Product not found.");

  const variant = await prisma.$transaction(async (tx) => {
    const sku = input.sku || (await buildSku(tx, product.name, input));

    const created = await tx.productVariant.create({
      data: {
        productId,
        sku,
        barcode: input.barcode ?? null,
        size: input.size ?? null,
        sizeOrder: input.sizeOrder,
        colorName: input.colorName ?? null,
        colorHex: input.colorHex ?? null,
        pricePaise: input.pricePaise,
        mrpPaise: input.mrpPaise,
        isActive: input.isActive,
        position: input.position,
        weightGrams: input.weightGrams ?? null,
        rackLocation: input.rackLocation ?? null,
        sectionId: input.sectionId ?? null,
      },
    });

    await tx.inventory.create({
      data: {
        variantId: created.id,
        onHand: input.onHand,
        lowStockThreshold: input.lowStockThreshold,
      },
    });

    if (input.onHand > 0) {
      await tx.stockMovement.create({
        data: {
          variantId: created.id,
          type: "PURCHASE",
          quantity: input.onHand,
          referenceType: "ProductVariantCreate",
          referenceId: created.id,
          note: "Opening stock",
          actorId: actor.id,
        },
      });
    }

    await recalculateProductMetrics(productId, tx);
    return created;
  });

  await audit(actor, {
    action: "catalog.variant.created",
    entityType: "ProductVariant",
    entityId: variant.id,
    after: { sku: variant.sku, productId },
  });

  return variant;
}

export async function updateVariant(id: string, input: VariantPatch, actor: Actor) {
  const existing = await prisma.productVariant.findUnique({
    where: { id },
    select: { id: true, productId: true, sku: true },
  });
  if (!existing) throw new NotFoundError("Variant not found.");

  if (
    input.pricePaise !== undefined &&
    input.mrpPaise !== undefined &&
    input.mrpPaise < input.pricePaise
  ) {
    throw new AppError(422, "INVALID_MRP", "MRP cannot be lower than the selling price.", {
      mrpPaise: ["MRP cannot be lower than the selling price."],
    });
  }

  const variant = await prisma.$transaction(async (tx) => {
    const updated = await tx.productVariant.update({
      where: { id },
      data: {
        ...(input.sku !== undefined ? { sku: input.sku } : {}),
        ...(input.barcode !== undefined ? { barcode: input.barcode } : {}),
        ...(input.size !== undefined ? { size: input.size } : {}),
        ...(input.sizeOrder !== undefined ? { sizeOrder: input.sizeOrder } : {}),
        ...(input.colorName !== undefined ? { colorName: input.colorName } : {}),
        ...(input.colorHex !== undefined ? { colorHex: input.colorHex } : {}),
        ...(input.pricePaise !== undefined ? { pricePaise: input.pricePaise } : {}),
        ...(input.mrpPaise !== undefined ? { mrpPaise: input.mrpPaise } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.position !== undefined ? { position: input.position } : {}),
        ...(input.weightGrams !== undefined ? { weightGrams: input.weightGrams } : {}),
        ...(input.rackLocation !== undefined ? { rackLocation: input.rackLocation } : {}),
        ...(input.sectionId !== undefined ? { sectionId: input.sectionId } : {}),
      },
    });

    if (input.onHand !== undefined || input.lowStockThreshold !== undefined) {
      await tx.inventory.upsert({
        where: { variantId: id },
        create: {
          variantId: id,
          onHand: input.onHand ?? 0,
          reserved: 0,
          lowStockThreshold: input.lowStockThreshold ?? 5,
        },
        update: {
          ...(input.onHand !== undefined ? { onHand: input.onHand } : {}),
          ...(input.lowStockThreshold !== undefined ? { lowStockThreshold: input.lowStockThreshold } : {}),
        },
      });
    }

    await recalculateProductMetrics(existing.productId, tx);
    return updated;
  });

  await audit(actor, {
    action: "catalog.variant.updated",
    entityType: "ProductVariant",
    entityId: id,
    before: { sku: existing.sku },
    after: { sku: variant.sku },
  });

  return variant;
}

export async function deleteVariant(id: string, actor: Actor) {
  const variant = await prisma.productVariant.findUnique({
    where: { id },
    select: {
      id: true,
      sku: true,
      productId: true,
      _count: { select: { orderItems: true, cartItems: true } },
    },
  });

  if (!variant) throw new NotFoundError("Variant not found.");

  if (variant._count.orderItems > 0) {
    throw new AppError(
      409,
      "VARIANT_HAS_ORDERS",
      "This variant appears in past orders. Deactivate it instead of deleting it.",
    );
  }

  if (variant._count.cartItems > 0) {
    throw new AppError(
      409,
      "VARIANT_IN_CARTS",
      "This variant is in active carts. Deactivate it instead of deleting it.",
    );
  }

  await prisma.$transaction(async (tx) => {
    const remaining = await tx.productVariant.count({ where: { productId: variant.productId } });
    if (remaining <= 1) {
      throw new AppError(
        422,
        "LAST_VARIANT",
        "A product needs at least one variant. Delete the product instead.",
      );
    }

    await tx.productVariant.delete({ where: { id } });
    await recalculateProductMetrics(variant.productId, tx);
  });

  await audit(actor, {
    action: "catalog.variant.deleted",
    entityType: "ProductVariant",
    entityId: id,
    before: { sku: variant.sku },
  });
}

export async function adjustInventory(
  variantId: string,
  input: InventoryInput,
  actor: Actor,
) {
  if (input.mode === "SET" && input.quantity < 0) {
    throw new AppError(400, "INVALID_STOCK_QUANTITY", "Stock quantity cannot be negative.");
  }

  const result = await prisma.$transaction(async (tx) => {
    const variant = await tx.productVariant.findFirst({
      where: { id: variantId, isDeleted: false, product: { isDeleted: false } },
      select: { id: true, sku: true, productId: true, inventory: true },
    });

    if (!variant) throw new NotFoundError("Variant not found.");

    const lockedRows = await tx.$queryRaw<
      Array<{ onHand: number; reserved: number; lowStockThreshold: number }>
    >`
      SELECT "onHand", "reserved", "lowStockThreshold"
      FROM "Inventory"
      WHERE "variantId" = ${variantId}
      FOR UPDATE
    `;

    const current = lockedRows[0]?.onHand ?? variant.inventory?.onHand ?? 0;
    const reserved = lockedRows[0]?.reserved ?? variant.inventory?.reserved ?? 0;
    const lowStockThreshold =
      lockedRows[0]?.lowStockThreshold ?? variant.inventory?.lowStockThreshold ?? 5;

    const nextOnHand =
      input.mode === "SET" ? input.quantity : Math.max(0, current + input.quantity);

    if (nextOnHand < reserved) {
      throw new AppError(
        409,
        "BELOW_RESERVED_STOCK",
        `Cannot reduce stock to ${nextOnHand} because ${reserved} unit(s) are reserved by active orders.`,
      );
    }

    const delta = nextOnHand - current;
    if (delta === 0) {
      return {
        inventory: { onHand: nextOnHand, reserved, id: variant.inventory?.id ?? null },
        current,
        nextOnHand,
        delta,
      };
    }

    const inventory = await tx.inventory.upsert({
      where: { variantId },
      update: { onHand: nextOnHand },
      create: {
        variantId,
        onHand: nextOnHand,
        lowStockThreshold,
      },
    });

    await tx.stockMovement.create({
      data: {
        variantId,
        type: delta > 0 ? "PURCHASE" : "ADJUSTMENT",
        quantity: delta,
        referenceType: "ManualAdjustment",
        referenceId: actor.id,
        note: input.note ?? (delta > 0 ? "Stock added" : "Stock reduced"),
        actorId: actor.id,
      },
    });

    await recalculateProductMetrics(variant.productId, tx);
    return { inventory, current, nextOnHand, delta };
  });

  if (result.delta !== 0 && result.inventory.id) {
    await audit(actor, {
      action: "catalog.inventory.adjusted",
      entityType: "Inventory",
      entityId: result.inventory.id,
      before: { onHand: result.current },
      after: { onHand: result.nextOnHand },
    });
  }

  return { onHand: result.inventory.onHand, reserved: result.inventory.reserved };
}

/* ------------------------------------------------------------------ */
/* Images                                                              */
/* ------------------------------------------------------------------ */

export async function addProductImage(productId: string, input: ImageInput, actor: Actor) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, images: { select: { position: true, isPrimary: true } } },
  });
  if (!product) throw new NotFoundError("Product not found.");

  if (input.variantIndex !== undefined) {
    const variants = await prisma.productVariant.findMany({
      where: { productId },
      orderBy: [{ sizeOrder: "asc" }, { position: "asc" }],
      select: { id: true },
    });
    const target = variants[input.variantIndex];
    if (!target) {
      throw new AppError(422, "INVALID_VARIANT", "Choose an existing variant for this image.");
    }

    return createImage(productId, target.id, input, actor);
  }

  return createImage(productId, null, input, actor);
}

async function createImage(
  productId: string,
  variantId: string | null,
  input: ImageInput,
  actor: Actor,
) {
  const image = await prisma.$transaction(async (tx) => {
    const hasPrimary = await tx.productImage.count({ where: { productId, isPrimary: true } });
    const makePrimary = input.isPrimary || hasPrimary === 0;

    if (makePrimary) {
      await tx.productImage.updateMany({ where: { productId }, data: { isPrimary: false } });
    }

    const nextPosition =
      input.position ||
      ((await tx.productImage.count({ where: { productId } })) as number);

    return tx.productImage.create({
      data: {
        productId,
        variantId,
        publicId: input.publicId,
        format: input.format,
        width: input.width,
        height: input.height,
        blurDataUrl: input.blurDataUrl ?? null,
        dominantHex: input.dominantHex ?? null,
        altText: input.altText,
        position: nextPosition,
        isPrimary: makePrimary,
      },
    });
  });

  await audit(actor, {
    action: "catalog.image.added",
    entityType: "ProductImage",
    entityId: image.id,
    after: { productId, publicId: image.publicId },
  });

  return image;
}

export async function updateProductImage(id: string, input: ImagePatch, actor: Actor) {
  const existing = await prisma.productImage.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Image not found.");

  const image = await prisma.$transaction(async (tx) => {
    if (input.isPrimary) {
      await tx.productImage.updateMany({
        where: { productId: existing.productId },
        data: { isPrimary: false },
      });
    }

    return tx.productImage.update({
      where: { id },
      data: {
        ...(input.altText !== undefined ? { altText: input.altText } : {}),
        ...(input.position !== undefined ? { position: input.position } : {}),
        ...(input.isPrimary !== undefined ? { isPrimary: input.isPrimary } : {}),
        ...(input.variantId !== undefined ? { variantId: input.variantId ?? null } : {}),
      },
    });
  });

  await audit(actor, {
    action: "catalog.image.updated",
    entityType: "ProductImage",
    entityId: id,
    before: { altText: existing.altText, isPrimary: existing.isPrimary },
    after: { altText: image.altText, isPrimary: image.isPrimary },
  });

  return image;
}

export async function deleteProductImage(id: string, actor: Actor) {
  const image = await prisma.productImage.findUnique({ where: { id } });
  if (!image) throw new NotFoundError("Image not found.");

  await prisma.$transaction(async (tx) => {
    await tx.productImage.delete({ where: { id } });

    if (image.isPrimary) {
      const next = await tx.productImage.findFirst({
        where: { productId: image.productId },
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        select: { id: true },
      });
      if (next) {
        await tx.productImage.update({ where: { id: next.id }, data: { isPrimary: true } });
      }
    }
  });

  await audit(actor, {
    action: "catalog.image.deleted",
    entityType: "ProductImage",
    entityId: id,
    before: { productId: image.productId, publicId: image.publicId },
  });

  return image;
}

/* ------------------------------------------------------------------ */
/* Admin reads                                                         */
/* ------------------------------------------------------------------ */

export async function listAdminProducts(params: {
  q?: string;
  status?: ProductStatus;
  categoryId?: string;
  brandId?: string;
  stockLevel?: "inStock" | "outOfStock" | "lowStock";
  sort?: string;
  page: number;
  perPage: number;
}) {
  const where: Prisma.ProductWhereInput = {
    isDeleted: false,
    ...(params.status ? { status: params.status } : {}),
    ...(params.categoryId ? { categoryId: params.categoryId } : {}),
    ...(params.brandId ? { brandId: params.brandId } : {}),
    ...(params.stockLevel === "inStock" ? { inStock: true } : {}),
    ...(params.stockLevel === "outOfStock" ? { inStock: false } : {}),
    ...(params.stockLevel === "lowStock" ? { inStock: true, totalStock: { lte: 10 } } : {}),
    ...(params.q
      ? {
          OR: [
            { name: { contains: params.q, mode: "insensitive" } },
            { slug: { contains: params.q, mode: "insensitive" } },
            { brand: { name: { contains: params.q, mode: "insensitive" } } },
            { variants: { some: { sku: { contains: params.q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };

  let orderBy: Prisma.ProductOrderByWithRelationInput[] = [{ updatedAt: "desc" }];
  switch (params.sort) {
    case "updatedAt-asc":
      orderBy = [{ updatedAt: "asc" }];
      break;
    case "price-desc":
      orderBy = [{ minPricePaise: "desc" }];
      break;
    case "price-asc":
      orderBy = [{ minPricePaise: "asc" }];
      break;
    case "name-asc":
      orderBy = [{ name: "asc" }];
      break;
    case "name-desc":
      orderBy = [{ name: "desc" }];
      break;
    case "stock-desc":
      orderBy = [{ totalStock: "desc" }];
      break;
    case "stock-asc":
      orderBy = [{ totalStock: "asc" }];
      break;
    default:
      orderBy = [{ updatedAt: "desc" }];
  }

  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      select: {
        id: true,
        name: true,
        slug: true,
        status: true,
        minPricePaise: true,
        maxPricePaise: true,
        maxMrpPaise: true,
        totalStock: true,
        inStock: true,
        createdAt: true,
        updatedAt: true,
        brand: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
        variants: {
          select: { sku: true },
          take: 1,
        },
        images: {
          select: { publicId: true, altText: true },
          orderBy: [{ isPrimary: "desc" }, { position: "asc" }],
          take: 1,
        },
        _count: { select: { variants: true } },
      },
      orderBy,
      skip: (params.page - 1) * params.perPage,
      take: params.perPage,
    }),
  ]);

  return {
    total,
    page: params.page,
    perPage: params.perPage,
    totalPages: Math.ceil(total / params.perPage),
    items: products.map((product) => ({
      id: product.id,
      name: product.name,
      slug: product.slug,
      sku: product.variants[0]?.sku ?? "—",
      status: product.status,
      brandName: product.brand?.name ?? null,
      categoryName: product.category.name,
      minPricePaise: product.minPricePaise,
      maxPricePaise: product.maxPricePaise,
      maxMrpPaise: product.maxMrpPaise,
      totalStock: product.totalStock,
      inStock: product.inStock,
      variantCount: product._count.variants,
      imageUrl: product.images[0] ? imageUrl(product.images[0].publicId, 120) : null,
      imageAlt: product.images[0]?.altText ?? product.name,
      updatedAt: product.updatedAt.toISOString(),
    })),
  };
}

export async function getAdminProduct(id: string) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      brand: true,
      category: true,
      tags: { include: { tag: true } },
      images: { orderBy: [{ position: "asc" }, { createdAt: "asc" }] },
      variants: {
        orderBy: [{ sizeOrder: "asc" }, { position: "asc" }],
        include: { inventory: true },
      },
    },
  });

  if (!product) return null;

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    status: product.status,
    description: product.description,
    highlights: product.highlights,
    specifications: product.specifications,
    hsnCode: product.hsnCode,
    gstRate: product.gstRate,
    countryOfOrigin: product.countryOfOrigin,
    isFeatured: product.isFeatured,
    isTrending: product.isTrending,
    category: { id: product.category.id, name: product.category.name, path: product.category.path },
    brand: product.brand ? { id: product.brand.id, name: product.brand.name } : null,
    tags: product.tags.map((entry) => entry.tag.name),
    images: product.images.map((image) => ({
      id: image.id,
      publicId: image.publicId,
      url: imageUrl(image.publicId, 240),
      altText: image.altText,
      width: image.width,
      height: image.height,
      position: image.position,
      isPrimary: image.isPrimary,
      variantId: image.variantId,
    })),
    variants: product.variants.map((variant) => ({
      id: variant.id,
      sku: variant.sku,
      barcode: variant.barcode,
      size: variant.size,
      sizeOrder: variant.sizeOrder,
      colorName: variant.colorName,
      colorHex: variant.colorHex,
      pricePaise: variant.pricePaise,
      mrpPaise: variant.mrpPaise,
      isActive: variant.isActive,
      position: variant.position,
      weightGrams: variant.weightGrams,
      rackLocation: variant.rackLocation,
      sectionId: variant.sectionId,
      onHand: variant.inventory?.onHand ?? 0,
      reserved: variant.inventory?.reserved ?? 0,
      lowStockThreshold: variant.inventory?.lowStockThreshold ?? 5,
    })),
    minPricePaise: product.minPricePaise,
    maxPricePaise: product.maxPricePaise,
    totalStock: product.totalStock,
    createdAt: product.createdAt.toISOString(),
    updatedAt: product.updatedAt.toISOString(),
  };
}

export type AdminProduct = NonNullable<Awaited<ReturnType<typeof getAdminProduct>>>;
export type AdminProductListItem = Awaited<ReturnType<typeof listAdminProducts>>["items"][number];
