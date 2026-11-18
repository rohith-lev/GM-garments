import { prisma } from "@/lib/db";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function GET() {
  try {
    const [brands, tags] = await Promise.all([
      prisma.brand.findMany({
        where: { isActive: true },
        select: { name: true, slug: true, _count: { select: { products: true } } },
        orderBy: [{ position: "asc" }, { name: "asc" }],
      }),
      prisma.tag.findMany({
        select: { name: true, slug: true, _count: { select: { products: true } } },
        orderBy: { name: "asc" },
        take: 60,
      }),
    ]);

    return apiSuccess({
      brands: brands.map(({ _count, ...brand }) => ({ ...brand, productCount: _count.products })),
      tags: tags.map(({ _count, ...tag }) => ({ ...tag, productCount: _count.products })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
