import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireAdminPage } from "@/lib/auth/session";
import { ProductForm } from "@/components/admin/product-form";

export const metadata: Metadata = {
  title: "Add New Product",
};

export const dynamic = "force-dynamic";

export default async function NewProductPage() {
  await requireAdminPage("catalog.manage");
  const [categories, brands] = await Promise.all([
    prisma.category.findMany({
      where: { isDeleted: false },
      select: { id: true, name: true, parentId: true, path: true },
      orderBy: { path: "asc" },
    }),
    prisma.brand.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="mx-auto max-w-6xl">
      <ProductForm categories={categories} brands={brands} />
    </div>
  );
}

