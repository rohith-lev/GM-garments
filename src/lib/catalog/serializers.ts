import type { ProductImage, ProductStatus } from "@prisma/client";

import { imageUrl } from "@/lib/catalog/media";
import { discountPercent } from "@/lib/pricing/money";

export type ProductCardDto = {
  id: string;
  slug: string;
  name: string;
  brandName: string | null;
  imageUrl: string;
  imageBlur: string | null;
  imageAlt: string;
  secondImageUrl: string | null;
  minPricePaise: number;
  maxPricePaise: number;
  maxMrpPaise: number;
  discountPercent: number;
  ratingAvg: number;
  ratingCount: number;
  inStock: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  createdAt: string;
};

type CardImage = Pick<
  ProductImage,
  "publicId" | "altText" | "blurDataUrl" | "position" | "isPrimary"
>;

export function primaryImage(images: CardImage[]): CardImage | null {
  if (images.length === 0) return null;
  return images.find((image) => image.isPrimary) ?? images[0] ?? null;
}

export function secondaryImage(images: CardImage[]): CardImage | null {
  const sorted = [...images].sort((a, b) => a.position - b.position);
  const primary = primaryImage(sorted);
  return sorted.find((image) => image !== primary) ?? null;
}

export function toProductCard(product: {
  id: string;
  slug: string;
  name: string;
  brand: { name: string } | null;
  images: CardImage[];
  minPricePaise: number;
  maxPricePaise: number;
  maxMrpPaise: number;
  ratingAvg: number;
  ratingCount: number;
  inStock: boolean;
  isFeatured: boolean;
  isTrending: boolean;
  createdAt: Date;
}): ProductCardDto {
  const primary = primaryImage(product.images);
  const secondary = secondaryImage(product.images);

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    brandName: product.brand?.name ?? null,
    imageUrl: imageUrl(primary?.publicId, 480),
    imageBlur: primary?.blurDataUrl ?? null,
    imageAlt: primary?.altText ?? product.name,
    secondImageUrl: secondary ? imageUrl(secondary.publicId, 480, { alt: true }) : null,
    minPricePaise: product.minPricePaise,
    maxPricePaise: product.maxPricePaise,
    maxMrpPaise: product.maxMrpPaise,
    discountPercent: discountPercent(product.maxMrpPaise, product.minPricePaise),
    ratingAvg: product.ratingAvg,
    ratingCount: product.ratingCount,
    inStock: product.inStock,
    isFeatured: product.isFeatured,
    isTrending: product.isTrending,
    createdAt: product.createdAt.toISOString(),
  };
}

export type CategoryNode = {
  id: string;
  name: string;
  slug: string;
  path: string;
  description: string | null;
  iconName: string | null;
  position: number;
  showInNav: boolean;
  productCount?: number;
  children: CategoryNode[];
};

export function toStatusLabel(status: ProductStatus): string {
  switch (status) {
    case "PUBLISHED":
      return "Published";
    case "ARCHIVED":
      return "Archived";
    default:
      return "Draft";
  }
}
