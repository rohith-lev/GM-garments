import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";

import { getCategoryTree, getStorefrontProduct, getRelatedProducts } from "@/lib/catalog/queries";
import { type ProductCardDto } from "@/lib/catalog/serializers";
import { StorefrontHeader } from "@/components/layout/storefront-header";
import { CategoryBar } from "@/components/layout/category-bar";
import { ProductDetails } from "@/components/storefront/product-details";
import { ProductCard, ProductRow, type ProductCardData } from "@/components/ui/product-card";
import { CartSheet } from "@/components/cart/cart-sheet";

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
      <CartSheet />

      <main className="container-page flex-1 py-4 md:py-6">
        {/* Breadcrumb Trail */}
        <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-xs text-muted overflow-x-auto">
          <Link href="/" className="hover:text-ink">Home</Link>
          <ChevronRight className="size-3 shrink-0" />
          {product.breadcrumbs.map((b) => (
            <span key={b.slug} className="flex items-center gap-1.5 shrink-0">
              <Link href={`/products?category=${b.slug}`} className="hover:text-ink">
                {b.name}
              </Link>
              <ChevronRight className="size-3 shrink-0" />
            </span>
          ))}
          <span className="font-semibold text-ink truncate">{product.name}</span>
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

      {/* Footer */}
      <footer className="mt-12 border-t border-line bg-ink text-white/70 text-xs py-8">
        <div className="container-page flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <p>&copy; {new Date().getFullYear()} GM Garments. Online payments only via Razorpay.</p>
          <div className="flex gap-4">
            <Link href="/privacy" className="hover:text-white">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white">Terms of Sale</Link>
            <Link href="/shipping-returns" className="hover:text-white">Returns &amp; Refund</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
