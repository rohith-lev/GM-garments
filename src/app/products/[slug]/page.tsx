import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";

import { getCategoryTree, getStorefrontProduct, getRelatedProducts } from "@/lib/catalog/queries";
import { type ProductCardDto } from "@/lib/catalog/serializers";
import { StorefrontHeader } from "@/components/layout/storefront-header";
import { StorefrontFooter } from "@/components/layout/storefront-footer";
import { CategoryBar } from "@/components/layout/category-bar";
import { ProductDetails } from "@/components/storefront/product-details";
import { ProductCard, ProductRow, type ProductCardData } from "@/components/ui/product-card";
import { appUrl } from "@/lib/env";
import { serializeJsonLd } from "@/lib/seo/json-ld";

export const dynamic = "force-dynamic";

type ProductPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getStorefrontProduct(slug);
  if (!product) {
    return { title: "Product Not Found" };
  }
  const priceRupees = Math.round(product.minPricePaise / 100);
  const title = `${product.name} (₹${priceRupees})`;
  const description =
    product.description ||
    `Shop ${product.name} at GM Garments Tirupur export surplus store for ₹${priceRupees}.`;
  const primaryImage = product.images[0]?.url;

  return {
    title,
    description,
    alternates: {
      canonical: `/products/${product.slug}`,
    },
    openGraph: {
      type: "website",
      url: `/products/${product.slug}`,
      title: `${title} | GM Garments`,
      description,
      ...(primaryImage ? { images: [{ url: primaryImage, alt: product.name }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | GM Garments`,
      description,
      ...(primaryImage ? { images: [primaryImage] } : {}),
    },
  };
}

function mapDtoToCardData(dto: ProductCardDto): ProductCardData {
  return {
    id: dto.id,
    href: `/products/${dto.slug}`,
    name: dto.name,
    brandName: dto.brandName,
    imageUrl: dto.imageUrl,
    secondImageUrl: dto.secondImageUrl,
    sellingPaise: dto.minPricePaise,
    mrpPaise: dto.maxMrpPaise,
    ratingAvg: dto.ratingAvg,
    ratingCount: dto.ratingCount,
    outOfStock: !dto.inStock,
    offerLabel: dto.discountPercent > 0 ? `${dto.discountPercent}% OFF` : undefined,
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;

  const [product, categoryTree] = await Promise.all([
    getStorefrontProduct(slug),
    getCategoryTree(),
  ]);

  if (!product) {
    notFound();
  }

  const relatedProducts = await getRelatedProducts(product.id, product.category.id, 5);
  const relatedCards = relatedProducts.map(mapDtoToCardData);

  const productUrl = `${appUrl.origin}/products/${product.slug}`;
  const productImages = product.images
    .map((img) => (img.url.startsWith("http") ? img.url : `${appUrl.origin}${img.url}`))
    .slice(0, 5);
  const priceRupees = (product.minPricePaise / 100).toFixed(2);
  const inStock = product.variants.some((v) => v.inStock);

  const productJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        name: product.name,
        description:
          product.description ||
          `Buy ${product.name} from GM Garments Tirupur export surplus collection.`,
        image: productImages,
        sku: product.variants[0]?.sku || product.id,
        ...(product.brand?.name
          ? { brand: { "@type": "Brand", name: product.brand.name } }
          : {}),
        offers: {
          "@type": "Offer",
          url: productUrl,
          priceCurrency: "INR",
          price: priceRupees,
          availability: inStock
            ? "https://schema.org/InStock"
            : "https://schema.org/OutOfStock",
          itemCondition: "https://schema.org/NewCondition",
        },
        ...(product.ratingCount > 0
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: product.ratingAvg,
                reviewCount: product.ratingCount,
              },
            }
          : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: appUrl.origin },
          ...product.breadcrumbs.map((b, idx) => ({
            "@type": "ListItem",
            position: idx + 2,
            name: b.name,
            item: `${appUrl.origin}/products?category=${encodeURIComponent(b.slug)}`,
          })),
          {
            "@type": "ListItem",
            position: product.breadcrumbs.length + 2,
            name: product.name,
            item: productUrl,
          },
        ],
      },
    ],
  };

  return (
    <div className="min-h-screen bg-page flex flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(productJsonLd) }}
      />
      <StorefrontHeader />
      <CategoryBar categories={categoryTree} />

      <main className="container-page flex-1 py-3 sm:py-6 pb-28 sm:pb-8">
        {/* Breadcrumb Trail */}
        <nav aria-label="Breadcrumb" className="mb-3.5 flex items-center gap-1.5 text-xs text-muted overflow-x-auto whitespace-nowrap px-1 [scrollbar-width:none]">
          <Link href="/" className="hover:text-ink shrink-0 font-medium">Home</Link>
          <ChevronRight className="size-3 shrink-0 text-muted/60" />
          {product.breadcrumbs.map((b) => (
            <span key={b.slug} className="flex items-center gap-1.5 shrink-0">
              <Link href={`/products?category=${b.slug}`} className="hover:text-ink">
                {b.name}
              </Link>
              <ChevronRight className="size-3 shrink-0 text-muted/60" />
            </span>
          ))}
          <span className="font-semibold text-ink truncate max-w-[180px] sm:max-w-none">{product.name}</span>
        </nav>

        {/* Product Details Section */}
        <div className="rounded-card border border-line bg-surface p-4 sm:p-6 md:p-8">
          <ProductDetails product={product} />
        </div>

        {/* Similar / Related Products Row */}
        {relatedCards.length > 0 ? (
          <div className="mt-8">
            <ProductRow
              title="Similar Products You Might Like"
              href={`/products?category=${product.category.slug}`}
              className="rounded-card border border-line"
            >
              {relatedCards.map((card) => (
                <div key={card.id} className="min-w-[200px] flex-[0_0_200px] sm:min-w-[220px] md:min-w-0 md:flex-auto">
                  <ProductCard product={card} />
                </div>
              ))}
            </ProductRow>
          </div>
        ) : null}
      </main>

      <StorefrontFooter />
    </div>
  );
}

