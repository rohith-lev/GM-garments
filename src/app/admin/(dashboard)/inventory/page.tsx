import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import {
  InventoryClientManager,
  type InventoryItemData,
  type InventoryStats,
} from "@/components/admin/inventory-client-manager";

export const metadata: Metadata = {
  title: "Inventory Management | GM Garments Admin",
};

export const dynamic = "force-dynamic";

export default async function AdminInventoryPage() {
  await requireAdmin("inventory.manage");

  // Initial server load for instant page rendering
  const perPage = 25;

  const activeInventoryWhere = {
    variant: {
      isDeleted: false,
      product: { isDeleted: false },
    },
  };

  const [
    totalCount,
    totalUnitsResult,
    outOfStockCount,
    lowStockCount,
    records,
    categories,
  ] = await Promise.all([
    prisma.inventory.count({ where: activeInventoryWhere }),
    prisma.inventory.aggregate({ where: activeInventoryWhere, _sum: { onHand: true } }),
    prisma.inventory.count({ where: { ...activeInventoryWhere, onHand: 0 } }),
    prisma.inventory.count({ where: { ...activeInventoryWhere, onHand: { gt: 0, lte: 10 } } }),
    prisma.inventory.findMany({
      where: activeInventoryWhere,
      include: {
        variant: {
          select: {
            id: true,
            sku: true,
            size: true,
            colorName: true,
            colorHex: true,
            pricePaise: true,
            mrpPaise: true,
            productId: true,
            product: {
              select: {
                id: true,
                name: true,
                slug: true,
                status: true,
                category: {
                  select: { id: true, name: true },
                },
                images: {
                  where: { isPrimary: true },
                  take: 1,
                  select: { publicId: true },
                },
              },
            },
          },
        },
      },
      orderBy: [{ onHand: "asc" }, { updatedAt: "desc" }],
      take: perPage,
    }),
    prisma.category.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const items: InventoryItemData[] = records.map((inv) => ({
    id: inv.id,
    variantId: inv.variantId,
    productId: inv.variant.productId,
    productName: inv.variant.product.name,
    productSlug: inv.variant.product.slug,
    productStatus: inv.variant.product.status,
    categoryName: inv.variant.product.category?.name || "Uncategorized",
    imagePublicId: inv.variant.product.images[0]?.publicId || null,
    sku: inv.variant.sku,
    size: inv.variant.size,
    colorName: inv.variant.colorName,
    colorHex: inv.variant.colorHex,
    pricePaise: inv.variant.pricePaise,
    mrpPaise: inv.variant.mrpPaise,
    onHand: inv.onHand,
    reserved: inv.reserved,
    lowStockThreshold: inv.lowStockThreshold,
    updatedAt: inv.updatedAt.toISOString(),
  }));

  const stats: InventoryStats = {
    totalSkus: totalCount,
    totalUnits: totalUnitsResult._sum.onHand || 0,
    lowStockCount,
    outOfStockCount,
  };

  return (
    <div className="space-y-6">
      <InventoryClientManager
        initialItems={items}
        initialStats={stats}
        categories={categories}
        initialTotal={totalCount}
        initialTotalPages={Math.ceil(totalCount / perPage)}
      />
    </div>
  );
}

