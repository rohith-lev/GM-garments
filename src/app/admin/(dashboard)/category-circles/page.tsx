import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import { categoryCirclesService } from "@/lib/catalog/category-circles-service";
import {
  CategoryCirclesClientManager,
  type CategoryCircleItem,
} from "@/components/admin/category-circles-client-manager";

export const metadata: Metadata = {
  title: "Category Circles Manager",
};

export const dynamic = "force-dynamic";

export default async function AdminCategoryCirclesPage() {
  await requireAdmin("catalog.manage");

  const [rawCircles, categories] = await Promise.all([
    categoryCirclesService.findMany(),
    prisma.category.findMany({
      where: { isDeleted: false },
      select: { id: true, name: true, slug: true },
      orderBy: { position: "asc" },
    }),
  ]);

  let circles = rawCircles;
  if (circles.length === 0) {
    circles = await categoryCirclesService.ensureDefaultSeed();
  }

  const initialItems: CategoryCircleItem[] = circles.map((c) => ({
    id: c.id,
    name: c.name,
    href: c.href,
    imageUrl: c.imageUrl,
    subtitle: c.subtitle,
    badge: c.badge,
    isOffer: c.isOffer,
    position: c.position,
    priority: c.priority,
    isActive: c.isActive,
    createdAt: c.createdAt instanceof Date ? c.createdAt.toISOString() : String(c.createdAt),
  }));

  return (
    <div className="space-y-6">
      <CategoryCirclesClientManager
        initialItems={initialItems}
        categories={categories}
      />
    </div>
  );
}
