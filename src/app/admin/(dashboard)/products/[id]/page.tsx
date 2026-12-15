import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdminPage } from "@/lib/auth/session";
import { getAdminProduct } from "@/lib/catalog/admin";
import { ProductForm } from "@/components/admin/product-form";

export const metadata: Metadata = {
  title: "Edit Product",
};

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditProductPage({ params }: Props) {
  await requireAdminPage("catalog.manage");
  const { id } = await params;
  const [product, categories, brands] = await Promise.all([
    getAdminProduct(id),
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

  if (!product) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl">
      <ProductForm initialData={product} categories={categories} brands={brands} />
    </div>
  );
}

