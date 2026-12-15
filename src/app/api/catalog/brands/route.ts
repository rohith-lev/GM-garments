import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { requestMeta } from "@/lib/security/request-meta";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const meta = requestMeta(request);
    await consumeRateLimit({
      key: `catalog:brands:${meta.rateLimitKey}`,
      limit: 120,
      windowSeconds: 60,
    });

    const publishedFilter = {
      status: "PUBLISHED" as const,
      isDeleted: false,
      category: { isActive: true, isDeleted: false },
    };

    const [brands, tags] = await Promise.all([
      prisma.brand.findMany({
        where: { isActive: true },
        select: {
          name: true,
          slug: true,
          _count: { select: { products: { where: publishedFilter } } },
        },
        orderBy: [{ position: "asc" }, { name: "asc" }],
      }),
      prisma.tag.findMany({
        select: {
          name: true,
          slug: true,
          _count: {
            select: {
              products: { where: { product: publishedFilter } },
            },
          },
        },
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
