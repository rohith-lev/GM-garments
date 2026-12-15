import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { ProductsClientTable } from "@/components/admin/products-client-table";

export const metadata: Metadata = {
  title: "Products Management",
};

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  await requireAdminPage("products.view");
  // Fetch categories and brands for filter dropdowns
  const [categories, brands] = await Promise.all([
    prisma.category.findMany({
      where: { isDeleted: false },
      select: { id: true, name: true, slug: true },
      orderBy: { name: "asc" },
    }),
    prisma.brand.findMany({
      where: { isActive: true },
      select: { id: true, name: true, slug: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-4">
      <ProductsClientTable categories={categories} brands={brands} />
    </div>
  );
}

