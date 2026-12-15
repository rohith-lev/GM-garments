import "server-only";

import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { imageUrl } from "@/lib/catalog/media";
import { searchAdapter } from "@/lib/catalog/search";
import { toProductCard, type CategoryNode, type ProductCardDto } from "@/lib/catalog/serializers";
import type { ProductListQuery } from "@/lib/validation/catalog";

export const PRODUCT_CARD_SELECT = {
  id: true,
  slug: true,
  name: true,
  minPricePaise: true,
  maxPricePaise: true,
  maxMrpPaise: true,
  ratingAvg: true,
  ratingCount: true,
  inStock: true,
  isFeatured: true,
  isTrending: true,
  createdAt: true,
  brand: { select: { name: true } },
  images: {
    select: {
      publicId: true,
      altText: true,
      blurDataUrl: true,
      position: true,
      isPrimary: true,
    },
    orderBy: [{ isPrimary: "desc" }, { position: "asc" }],
    take: 2,
  },
} satisfies Prisma.ProductSelect;

export type StorefrontListing = {
  items: ProductCardDto[];
  page: number;
  perPage: number;
  total: number;
  totalPages: number;
};

async function categoryScopeIds(category: string): Promise<string[]> {
  const match = await prisma.category.findFirst({
    where: {
      isActive: true,
      isDeleted: false,
      OR: [{ slug: category }, { path: category.startsWith("/") ? category : `/${category}` }],
    },
    select: { id: true, path: true },
  });

  if (!match) return [];

  const descendants = await prisma.category.findMany({
    where: {
      isActive: true,
      isDeleted: false,
      OR: [{ id: match.id }, { path: { startsWith: `${match.path}/` } }],
    },
    select: { id: true },
  });

  return descendants.map((entry) => entry.id);
}

export function buildStorefrontWhere(
  query: ProductListQuery,
  scopeIds: string[] | null,
): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {
    status: "PUBLISHED",
    isDeleted: false,
    category: { isActive: true, isDeleted: false },
    ...(query.featured ? { isFeatured: true } : {}),
    ...(query.inStock ? { inStock: true } : {}),
  };

  const and: Prisma.ProductWhereInput[] = [
    { OR: [{ brandId: null }, { brand: { isActive: true } }] },
  ];

  if (scopeIds) {
    and.push({ categoryId: { in: scopeIds } });
  }

  if (query.brand.length > 0) {
    and.push({ brand: { slug: { in: query.brand } } });
  }

  if (query.tag.length > 0) {
    and.push({ tags: { some: { tag: { slug: { in: query.tag } } } } });
  }

  if (query.size.length > 0) {
    for (const size of query.size) {
      and.push({ variants: { some: { isActive: true, isDeleted: false, size } } });
    }
  }

  if (query.color.length > 0) {
    for (const color of query.color) {
      and.push({
        variants: {
          some: {
            isActive: true,
            isDeleted: false,
            OR: [
              { colorHex: { equals: color, mode: "insensitive" } },
              { colorName: { equals: color, mode: "insensitive" } },
            ],
          },
        },
      });
    }
  }

  if (typeof query.minPrice === "number") {
    and.push({ minPricePaise: { gte: query.minPrice } });
  }

  if (typeof query.maxPrice === "number") {
    and.push({ minPricePaise: { lte: query.maxPrice } });
  }

  if (typeof query.rating === "number" && query.rating > 0) {
    and.push({ ratingAvg: { gte: query.rating } });
  }

  if (and.length > 0) where.AND = and;

  return where;
}

function orderForSort(sort: ProductListQuery["sort"]): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "price-asc":
      return [{ minPricePaise: "asc" }, { createdAt: "desc" }];
    case "price-desc":
      return [{ minPricePaise: "desc" }, { createdAt: "desc" }];
    case "newest":
      return [{ createdAt: "desc" }, { publishedAt: "desc" }];
    case "rating":
      return [{ ratingAvg: "desc" }, { ratingCount: "desc" }];
    case "popular":
    case "discount":
    default:
      return [
        { isFeatured: "desc" },
        { isTrending: "desc" },
        { createdAt: "desc" },
        { soldCount: "desc" },
      ];
  }
}

function calcOfferRatio(minPricePaise: number, maxMrpPaise: number): number {
  if (maxMrpPaise <= 0 || minPricePaise <= 0 || minPricePaise >= maxMrpPaise) return 0;
  return Math.round(((maxMrpPaise - minPricePaise) / maxMrpPaise) * 100);
}

async function listBySmartRanking(
  where: Prisma.ProductWhereInput,
  sort: ProductListQuery["sort"],
  page: number,
  perPage: number,
  minDiscount?: number,
): Promise<StorefrontListing> {
  const rawCandidates = await prisma.product.findMany({
    where,
    select: {
      id: true,
      isFeatured: true,
      isTrending: true,
      minPricePaise: true,
      maxMrpPaise: true,
      soldCount: true,
      createdAt: true,
      ratingAvg: true,
      ratingCount: true,
    },
    take: 500,
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
  });

  const candidates =
    typeof minDiscount === "number" && minDiscount > 0
      ? rawCandidates.filter((c) => calcOfferRatio(c.minPricePaise, c.maxMrpPaise) >= minDiscount)
      : rawCandidates;

  candidates.sort((a, b) => {
    const aOffer = calcOfferRatio(a.minPricePaise, a.maxMrpPaise);
    const bOffer = calcOfferRatio(b.minPricePaise, b.maxMrpPaise);

    if (sort === "price-asc") {
      return a.minPricePaise - b.minPricePaise || b.createdAt.getTime() - a.createdAt.getTime();
    }
    if (sort === "price-desc") {
      return b.minPricePaise - a.minPricePaise || b.createdAt.getTime() - a.createdAt.getTime();
    }
    if (sort === "newest") {
      return b.createdAt.getTime() - a.createdAt.getTime();
    }
    if (sort === "rating") {
      return Number(b.ratingAvg) - Number(a.ratingAvg) || b.ratingCount - a.ratingCount;
    }
    if (sort === "discount") {
      if (bOffer !== aOffer) return bOffer - aOffer;
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
      return b.createdAt.getTime() - a.createdAt.getTime();
    }

    // "popular" / "relevance": Featured first, then highest offer %, then newest, then trending & soldCount
    if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
    if (bOffer !== aOffer) return bOffer - aOffer;
    const timeDiff = b.createdAt.getTime() - a.createdAt.getTime();
    if (timeDiff !== 0) return timeDiff;
    if (a.isTrending !== b.isTrending) return a.isTrending ? -1 : 1;
    return b.soldCount - a.soldCount;
  });

  const total = candidates.length;
  const start = (page - 1) * perPage;
  const pageIds = candidates.slice(start, start + perPage).map((c) => c.id);

  if (pageIds.length === 0) {
    return { items: [], page, perPage, total, totalPages: Math.ceil(total / perPage) };
  }

  const products = await prisma.product.findMany({
    where: { id: { in: pageIds } },
    select: PRODUCT_CARD_SELECT,
  });

  const byId = new Map(products.map((p) => [p.id, p]));
  const items = pageIds
    .map((id) => byId.get(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map(toProductCard);

  return {
    items,
    page,
    perPage,
    total,
    totalPages: Math.ceil(total / perPage),
  };
}

export async function listStorefrontProducts(
  query: ProductListQuery,
): Promise<StorefrontListing> {
  const scopeIds = query.category ? await categoryScopeIds(query.category) : null;

  if (scopeIds && scopeIds.length === 0) {
    return { items: [], page: query.page, perPage: query.perPage, total: 0, totalPages: 0 };
  }

  const where = buildStorefrontWhere(query, scopeIds);
  const term = query.q?.trim();

  // Relevance ordering is delegated to the search adapter; everything else is
  // plain Prisma filtering so the same query builder powers facets later.
  if (term) {
    const rankedIds = await searchAdapter.rankProductIds(term, 500);

    if (rankedIds.length === 0) {
      return { items: [], page: query.page, perPage: query.perPage, total: 0, totalPages: 0 };
    }

    const scopedWhere: Prisma.ProductWhereInput = { ...where, id: { in: rankedIds } };

    if (query.sort === "relevance") {
      const matching = await prisma.product.findMany({
        where: scopedWhere,
        select: { id: true },
      });
      const matchingSet = new Set(matching.map((m) => m.id));
      const orderedIds = rankedIds.filter((id) => matchingSet.has(id));
      const total = orderedIds.length;
      const start = (query.page - 1) * query.perPage;
      const pageIds = orderedIds.slice(start, start + query.perPage);

      const products = await prisma.product.findMany({
        where: { ...scopedWhere, id: { in: pageIds } },
        select: PRODUCT_CARD_SELECT,
      });

      const byId = new Map(products.map((product) => [product.id, product]));
      const items = pageIds
        .map((id) => byId.get(id))
        .filter((product): product is NonNullable<typeof product> => Boolean(product))
        .map(toProductCard);

      return {
        items,
        page: query.page,
        perPage: query.perPage,
        total,
        totalPages: Math.ceil(total / query.perPage),
      };
    }

    if (query.sort === "popular" || query.sort === "discount" || (typeof query.discount === "number" && query.discount > 0)) {
      return listBySmartRanking(scopedWhere, query.sort, query.page, query.perPage, query.discount);
    }

    const [total, products] = await Promise.all([
      prisma.product.count({ where: scopedWhere }),
      prisma.product.findMany({
        where: scopedWhere,
        select: PRODUCT_CARD_SELECT,
        orderBy: orderForSort(query.sort),
        skip: (query.page - 1) * query.perPage,
        take: query.perPage,
      }),
    ]);

    return {
      items: products.map(toProductCard),
      page: query.page,
      perPage: query.perPage,
      total,
      totalPages: Math.ceil(total / query.perPage),
    };
  }

  if (
    query.sort === "relevance" ||
    query.sort === "popular" ||
    query.sort === "discount" ||
    (typeof query.discount === "number" && query.discount > 0)
  ) {
    return listBySmartRanking(where, query.sort, query.page, query.perPage, query.discount);
  }

  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      select: PRODUCT_CARD_SELECT,
      orderBy: orderForSort(query.sort),
      skip: (query.page - 1) * query.perPage,
      take: query.perPage,
    }),
  ]);

  return {
    items: products.map(toProductCard),
    page: query.page,
    perPage: query.perPage,
    total,
    totalPages: Math.ceil(total / query.perPage),
  };
}

export type StorefrontVariant = {
  id: string;
  sku: string;
  size: string | null;
  sizeOrder: number;
  colorName: string | null;
  colorHex: string | null;
  pricePaise: number;
  mrpPaise: number;
  inStock: boolean;
  availableQuantity: number;
};

export type StorefrontProduct = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  highlights: string[];
  specifications: Record<string, string> | null;
  status: string;
  hsnCode: string | null;
  gstRate: number;
  countryOfOrigin: string;
  ratingAvg: number;
  ratingCount: number;
  soldCount: number;
  isFeatured: boolean;
  isTrending: boolean;
  minPricePaise: number;
  maxPricePaise: number;
  maxMrpPaise: number;
  discountPercent: number;
  inStock: boolean;
  tags: { name: string; slug: string }[];
  brand: { id: string; name: string; slug: string } | null;
  category: { id: string; name: string; slug: string; path: string };
  breadcrumbs: { name: string; slug: string; path: string }[];
  images: {
    id: string;
    url: string;
    thumbUrl: string;
    altText: string;
    blurDataUrl: string | null;
    width: number;
    height: number;
    variantId: string | null;
    colorName: string | null;
  }[];
  variants: StorefrontVariant[];
};

export async function getStorefrontProduct(slug: string): Promise<StorefrontProduct | null> {
  const product = await prisma.product.findFirst({
    where: {
      slug,
      status: "PUBLISHED",
      isDeleted: false,
      category: { isActive: true, isDeleted: false },
      OR: [{ brandId: null }, { brand: { isActive: true } }],
    },
    include: {
      brand: true,
      category: true,
      tags: { include: { tag: true } },
      images: {
        orderBy: [{ position: "asc" }, { createdAt: "asc" }],
        include: { variant: { select: { id: true, colorName: true } } },
      },
      variants: {
        where: { isActive: true, isDeleted: false },
        orderBy: [{ sizeOrder: "asc" }, { position: "asc" }],
        include: { inventory: true },
      },
    },
  });

  if (!product) return null;

  const ancestorPaths = product.category.path
    .split("/")
    .filter(Boolean)
    .map((_, index, parts) => `/${parts.slice(0, index + 1).join("/")}`);

  const ancestors = await prisma.category.findMany({
    where: { path: { in: ancestorPaths }, isActive: true, isDeleted: false },
    select: { name: true, slug: true, path: true },
    orderBy: { path: "asc" },
  });

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    description: product.description,
    highlights: product.highlights,
    specifications:
      product.specifications && typeof product.specifications === "object"
        ? (product.specifications as Record<string, string>)
        : null,
    status: product.status,
    hsnCode: product.hsnCode,
    gstRate: product.gstRate,
    countryOfOrigin: product.countryOfOrigin,
    ratingAvg: product.ratingAvg,
    ratingCount: product.ratingCount,
    soldCount: product.soldCount,
    isFeatured: product.isFeatured,
    isTrending: product.isTrending,
    minPricePaise: product.minPricePaise,
    maxPricePaise: product.maxPricePaise,
    maxMrpPaise: product.maxMrpPaise,
    discountPercent:
      product.maxMrpPaise > product.minPricePaise
        ? Math.round(
            ((product.maxMrpPaise - product.minPricePaise) / product.maxMrpPaise) * 100,
          )
        : 0,
    inStock: product.inStock,
    tags: product.tags.map((entry) => ({ name: entry.tag.name, slug: entry.tag.slug })),
    brand: product.brand
      ? { id: product.brand.id, name: product.brand.name, slug: product.brand.slug }
      : null,
    category: {
      id: product.category.id,
      name: product.category.name,
      slug: product.category.slug,
      path: product.category.path,
    },
    breadcrumbs: ancestors,
    images: product.images.map((image) => ({
      id: image.id,
      url: imageUrl(image.publicId, 1000),
      thumbUrl: imageUrl(image.publicId, 160),
      altText: image.altText,
      blurDataUrl: image.blurDataUrl,
      width: image.width,
      height: image.height,
      variantId: image.variantId ?? null,
      colorName: image.variant?.colorName ?? null,
    })),
    variants: product.variants.map((variant) => {
      const available = variant.inventory
        ? Math.max(0, variant.inventory.onHand - variant.inventory.reserved)
        : 0;

      return {
        id: variant.id,
        sku: variant.sku,
        size: variant.size,
        sizeOrder: variant.sizeOrder,
        colorName: variant.colorName,
        colorHex: variant.colorHex,
        pricePaise: variant.pricePaise,
        mrpPaise: variant.mrpPaise,
        inStock: available > 0,
        availableQuantity: available,
      };
    }),
  };
}

export async function getRelatedProducts(productId: string, categoryId: string, take = 8) {
  const products = await prisma.product.findMany({
    where: { status: "PUBLISHED", isDeleted: false, categoryId, id: { not: productId } },
    select: PRODUCT_CARD_SELECT,
    orderBy: [{ soldCount: "desc" }, { ratingAvg: "desc" }],
    take,
  });

  return products.map(toProductCard);
}

type CategoryRecord = {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
  path: string;
  description: string | null;
  iconName: string | null;
  position: number;
  showInNav: boolean;
};

function buildTree(
  records: CategoryRecord[],
  counts: Map<string, number>,
): CategoryNode[] {
  const byParent = new Map<string | null, CategoryNode[]>();

  for (const record of records) {
    const node: CategoryNode = {
      id: record.id,
      name: record.name,
      slug: record.slug,
      path: record.path,
      description: record.description,
      iconName: record.iconName,
      position: record.position,
      showInNav: record.showInNav,
      productCount: counts.get(record.id) ?? 0,
      children: [],
    };

    const siblings = byParent.get(record.parentId) ?? [];
    siblings.push(node);
    byParent.set(record.parentId, siblings);
  }

  for (const nodes of byParent.values()) {
    nodes.sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
  }

  const attach = (parentId: string | null): CategoryNode[] =>
    (byParent.get(parentId) ?? []).map((node) => {
      const children = attach(node.id);
      if (!parentId) {
        node.productCount = (node.productCount ?? 0) + children.reduce(
          (sum, child) => sum + (child.productCount ?? 0),
          0,
        );
      }
      return { ...node, children };
    });

  return attach(null);
}

export async function getCategoryTree(): Promise<CategoryNode[]> {
  const [categories, counts] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true, isDeleted: false, showInNav: true },
      select: {
        id: true,
        parentId: true,
        name: true,
        slug: true,
        path: true,
        description: true,
        iconName: true,
        position: true,
        showInNav: true,
      },
      orderBy: [{ position: "asc" }, { name: "asc" }],
    }),
    prisma.product.groupBy({
      by: ["categoryId"],
      where: { status: "PUBLISHED", isDeleted: false },
      _count: { _all: true },
    }),
  ]);

  const countMap = new Map(counts.map((entry) => [entry.categoryId, entry._count._all]));
  return buildTree(categories as CategoryRecord[], countMap);
}

export async function getCategoryBySlug(slug: string) {
  return prisma.category.findFirst({
    where: { slug, isActive: true, isDeleted: false },
    select: {
      id: true,
      name: true,
      slug: true,
      path: true,
      description: true,
      metaTitle: true,
      metaDescription: true,
      parentId: true,
    },
  });
}
