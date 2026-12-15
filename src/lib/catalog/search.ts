import "server-only";

import { prisma } from "@/lib/db";
import { imageUrl } from "@/lib/catalog/media";

/**
 * Search stays behind this interface so Meilisearch (or any other engine) can
 * replace Postgres FTS without touching the listing code.
 */
export type SearchSuggestionProduct = {
  id: string;
  name: string;
  slug: string;
  brandName: string | null;
  categoryName: string;
  categorySlug: string;
  minPricePaise: number;
  imageUrl: string | null;
};

export type SearchAdapter = {
  rankProductIds(term: string, limit: number): Promise<string[]>;
  suggestions(term: string): Promise<{
    products: SearchSuggestionProduct[];
    categories: { name: string; slug: string }[];
    brands: { name: string; slug: string }[];
  }>;
};

const MAX_RANKED_IDS = 500;

export const postgresSearch: SearchAdapter = {
  async rankProductIds(term, limit) {
    const safeLimit = Math.min(Math.max(limit, 1), MAX_RANKED_IDS);
    const like = `%${term.replaceAll("%", "\\%").replaceAll("_", "\\_")}%`;

    const rows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT p."id"
      FROM "Product" p
      INNER JOIN "Category" c ON p."categoryId" = c."id"
      WHERE p."status" = 'PUBLISHED'
        AND p."isDeleted" = false
        AND c."isActive" = true
        AND c."isDeleted" = false
        AND (
          p."searchVector" @@ websearch_to_tsquery('simple', ${term})
          OR p."name" ILIKE ${like}
          OR p."searchText" ILIKE ${like}
          OR similarity(p."name", ${term}) > 0.2
        )
      ORDER BY
        ts_rank(p."searchVector", websearch_to_tsquery('simple', ${term})) DESC,
        similarity(p."name", ${term}) DESC,
        p."soldCount" DESC,
        p."createdAt" DESC
      LIMIT ${safeLimit}
    `;

    return rows.map((row) => row.id);
  },

  async suggestions(term) {
    const like = `%${term.replaceAll("%", "\\%").replaceAll("_", "\\_")}%`;

    const [products, categories, brands] = await Promise.all([
      prisma.$queryRaw<{
        id: string;
        name: string;
        slug: string;
        minPricePaise: number;
        brandName: string | null;
        categoryName: string;
        categorySlug: string;
        publicId: string | null;
      }[]>`
        SELECT p."id", p."name", p."slug", p."minPricePaise",
          b."name" AS "brandName",
          c."name" AS "categoryName",
          c."slug" AS "categorySlug",
          (SELECT i."publicId" FROM "ProductImage" i
            WHERE i."productId" = p."id"
            ORDER BY i."isPrimary" DESC, i."position" ASC
            LIMIT 1) AS "publicId"
        FROM "Product" p
        INNER JOIN "Category" c ON p."categoryId" = c."id"
        LEFT JOIN "Brand" b ON p."brandId" = b."id"
        WHERE p."status" = 'PUBLISHED'
          AND p."isDeleted" = false
          AND c."isActive" = true
          AND c."isDeleted" = false
          AND (p."name" ILIKE ${like} OR similarity(p."name", ${term}) > 0.2)
        ORDER BY similarity(p."name", ${term}) DESC, p."soldCount" DESC
        LIMIT 6
      `,
      prisma.category.findMany({
        where: { isActive: true, isDeleted: false, name: { contains: term, mode: "insensitive" } },
        select: { name: true, slug: true },
        orderBy: { position: "asc" },
        take: 4,
      }),
      prisma.brand.findMany({
        where: { isActive: true, name: { contains: term, mode: "insensitive" } },
        select: { name: true, slug: true },
        orderBy: { position: "asc" },
        take: 3,
      }),
    ]);

    return {
      products: products.map((product) => ({
        id: product.id,
        name: product.name,
        slug: product.slug,
        brandName: product.brandName ?? null,
        categoryName: product.categoryName,
        categorySlug: product.categorySlug,
        minPricePaise: Number(product.minPricePaise ?? 0),
        imageUrl: product.publicId ? imageUrl(product.publicId, 160) : null,
      })),
      categories,
      brands,
    };
  },
};

export const searchAdapter: SearchAdapter = postgresSearch;

export { MAX_RANKED_IDS };
