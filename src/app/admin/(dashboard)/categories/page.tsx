import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { CategoryTreeManager } from "@/components/admin/category-tree-manager";

export const metadata: Metadata = {
  title: "Categories Management",
};

export const dynamic = "force-dynamic";

export default async function AdminCategoriesPage() {
  await requireAdminPage("catalog.manage");
  const rawCategories = await prisma.category.findMany({
    where: { isDeleted: false },
    select: {
      id: true,
      name: true,
      slug: true,
      path: true,
      parentId: true,
      description: true,
      iconName: true,
      imagePublicId: true,
      position: true,
      isActive: true,
      showInNav: true,
      _count: {
        select: {
          products: { where: { isDeleted: false } },
          children: { where: { isDeleted: false } },
        },
      },
    },
    orderBy: [{ path: "asc" }, { position: "asc" }],
  });

  const categories = rawCategories.map(({ _count, ...c }) => ({
    ...c,
    productCount: _count.products,
    childCount: _count.children,
  }));

  return (
    <div className="mx-auto max-w-5xl">
      <CategoryTreeManager initialCategories={categories} />
    </div>
  );
}

