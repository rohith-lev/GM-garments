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

export const dynamic = "force-dynamic";

type ProductPageProps = {
  params: Promise<{ slug: string }>;
};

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

  return (
    <div className="min-h-screen bg-page flex flex-col">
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

