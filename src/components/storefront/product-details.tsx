"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Star,
  Check,
  MapPin,
  Tag,
  ShoppingBag,
  Zap,
} from "lucide-react";

import { useCart } from "@/components/cart/cart-context";
import { formatPaise, discountPercent } from "@/lib/pricing/money";
import { cn } from "@/lib/utils/cn";

export type ProductDetailVariant = {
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

export type ProductDetailData = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  highlights: string[];
  specifications: Record<string, string> | null;
  ratingAvg: number;
  ratingCount: number;
  soldCount: number;
  hsnCode: string | null;
  gstRate: number;
  countryOfOrigin: string;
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
  }[];
  variants: ProductDetailVariant[];
};

export function ProductDetails({ product }: { product: ProductDetailData }) {
  const router = useRouter();
  const { addItem, setIsCartOpen } = useCart();

  // Active state
  const [selectedImageIndex, setSelectedImageIndex] = React.useState(0);
  const [selectedVariantId, setSelectedVariantId] = React.useState(
    product.variants[0]?.id || "",
  );

  // Delivery check state
  const [pincode, setPincode] = React.useState("");
  const [deliveryStatus, setDeliveryStatus] = React.useState<string | null>(null);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ||
    product.variants[0];

  const currentPrice = selectedVariant?.pricePaise || 0;
  const currentMrp = selectedVariant?.mrpPaise || 0;
  const currentDiscount = discountPercent(currentMrp, currentPrice);
  const inStock = selectedVariant?.inStock ?? false;
  const stockQty = selectedVariant?.availableQuantity ?? 0;

  // Unique sizes and colors across variants
  const availableSizes = Array.from(
    new Set(product.variants.map((v) => v.size).filter(Boolean)),
  ) as string[];

  const availableColors = Array.from(
    new Map(
      product.variants
        .filter((v) => v.colorName && v.colorHex)
        .map((v) => [v.colorName!, { name: v.colorName!, hex: v.colorHex! }]),
    ).values(),
  );

  const handleSizeSelect = (size: string) => {
    // Find variant with matching size and current color (if possible)
    const match =
      product.variants.find(
        (v) =>
          v.size === size &&
          (!selectedVariant?.colorName || v.colorName === selectedVariant.colorName),
      ) || product.variants.find((v) => v.size === size);
    if (match) setSelectedVariantId(match.id);
  };

  const handleColorSelect = (colorName: string) => {
    const match =
      product.variants.find(
        (v) =>
          v.colorName === colorName &&
          (!selectedVariant?.size || v.size === selectedVariant.size),
      ) || product.variants.find((v) => v.colorName === colorName);
    if (match) setSelectedVariantId(match.id);
  };

  const handleAddToCart = () => {
    if (!selectedVariant || !inStock) return;
    const primaryImg = product.images[0]?.url || "/placeholder-product.svg";

    addItem({
      id: selectedVariant.id,
      productId: product.id,
      name: product.name,
      brandName: product.brand?.name ?? null,
      sku: selectedVariant.sku,
      size: selectedVariant.size,
      colorName: selectedVariant.colorName,
      pricePaise: selectedVariant.pricePaise,
      mrpPaise: selectedVariant.mrpPaise,
      imageUrl: primaryImg,
      maxStock: selectedVariant.availableQuantity,
    });
  };

  const handleBuyNow = () => {
    handleAddToCart();
    setIsCartOpen(false);
    router.push("/login");
  };

  const handleCheckPincode = (e: React.FormEvent) => {
    e.preventDefault();
    if (/^\d{6}$/.test(pincode.trim())) {
      setDeliveryStatus(`Delivery by ${getEstimatedDate(3)} | Free Express Delivery`);
    } else {
      setDeliveryStatus("Please enter a valid 6-digit PIN code.");
    }
  };

  function getEstimatedDate(daysToAdd: number): string {
    const d = new Date();
    d.setDate(d.getDate() + daysToAdd);
    return d.toLocaleDateString("en-IN", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  }

  const activeImage =
    product.images[selectedImageIndex] ||
    product.images[0] || {
      url: "/placeholder-product.svg",
      altText: product.name,
    };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* LEFT: Product Image Gallery (5 cols) */}
      <div className="lg:col-span-5">
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-start sticky top-20">
          {/* Thumbnails */}
          {product.images.length > 1 ? (
            <div className="flex sm:flex-col gap-2 overflow-x-auto sm:overflow-y-auto sm:max-h-[500px] shrink-0 [scrollbar-width:none]">
              {product.images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageIndex(idx)}
                  className={cn(
                    "relative size-16 shrink-0 overflow-hidden rounded-control border-2 bg-surface transition-all",
                    selectedImageIndex === idx
                      ? "border-gold ring-1 ring-gold"
                      : "border-line hover:border-gold/50",
                  )}
                  aria-label={`View image ${idx + 1}`}
                >
                  <Image
                    src={img.thumbUrl}
                    alt={img.altText}
                    fill
                    className="object-contain p-1"
                    sizes="64px"
                  />
                </button>
              ))}
            </div>
          ) : null}

          {/* Main Primary Image */}
          <div className="relative aspect-[3/4] w-full flex-1 overflow-hidden rounded-card border border-line bg-surface">
            <Image
              src={activeImage.url}
              alt={activeImage.altText}
              fill
              priority
              className="object-contain p-4 transition-transform duration-300 hover:scale-105"
              sizes="(max-width: 1024px) 100vw, 40vw"
            />

            {/* Discount Badge */}
            {currentDiscount > 0 ? (
              <span className="absolute left-3 top-3 rounded-full bg-success px-2.5 py-1 text-xs font-black text-white shadow-sm">
                {currentDiscount}% OFF
              </span>
            ) : null}
          </div>
        </div>

        {/* Desktop CTA Action Buttons */}
        <div className="mt-5 hidden sm:grid sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={!inStock}
            onClick={handleAddToCart}
            className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-gold px-5 text-sm font-bold text-charcoal shadow-sm transition-transform hover:scale-[1.02] hover:bg-gold-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ShoppingBag className="size-4.5" />
            <span>ADD TO CART</span>
          </button>
          <button
            type="button"
            disabled={!inStock}
            onClick={handleBuyNow}
            className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#17191F] px-5 text-sm font-bold text-white shadow-sm transition-transform hover:scale-[1.02] hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Zap className="size-4.5 text-gold" />
            <span>BUY NOW</span>
          </button>
        </div>
      </div>

      {/* RIGHT: Product Details, Variant Selection & Specs (7 cols) */}
      <div className="lg:col-span-7 space-y-6">
        {/* Brand & Title */}
        <div>
          {product.brand ? (
            <Link
              href={`/products?brand=${product.brand.slug}`}
              className="text-xs font-bold uppercase tracking-widest text-gold-dark hover:underline"
            >
              {product.brand.name}
            </Link>
          ) : null}
          <h1 className="mt-1 text-xl font-bold text-ink sm:text-2xl leading-snug">
            {product.name}
          </h1>

          {/* Ratings Pill */}
          <div className="mt-2.5 flex items-center gap-3">
            <div className="flex items-center gap-1 rounded bg-success px-2 py-0.5 text-xs font-bold text-white shadow-xs">
              <span>{product.ratingAvg.toFixed(1)}</span>
              <Star className="size-3 fill-white" />
            </div>
            <span className="text-xs font-semibold text-muted">
              {product.ratingCount} Ratings &amp; Reviews
            </span>
            <span className="text-muted/40">•</span>
            <span className="text-xs font-medium text-muted">
              {product.soldCount}+ bought recently
            </span>
          </div>
        </div>

        {/* Special Price Block */}
        <div className="rounded-2xl border border-line bg-white/95 p-5 shadow-soft">
          <div className="flex items-baseline gap-3">
            <span className="text-2xl font-black text-ink sm:text-3xl">
              {formatPaise(currentPrice)}
            </span>
            {currentMrp > currentPrice ? (
              <span className="text-sm font-medium text-muted line-through">
                {formatPaise(currentMrp)}
              </span>
            ) : null}
            {currentDiscount > 0 ? (
              <span className="text-sm font-bold text-success">
                {currentDiscount}% off
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-[11px] text-muted">
            Inclusive of all taxes &bull; GST rate: {product.gstRate}% &bull; HSN:{" "}
            {product.hsnCode || "61091000"}
          </p>

          {/* Stock Availability */}
          <div className="mt-3 border-t border-line pt-2.5">
            {inStock ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-success">
                <Check className="size-4" />
                <span>In Stock ({stockQty} units ready to ship)</span>
              </span>
            ) : (
              <span className="text-xs font-bold text-danger">Currently Out of Stock</span>
            )}
          </div>
        </div>

        {/* Available Offers Box */}
        <div className="rounded-2xl border border-gold-soft bg-cream/70 p-5 shadow-soft">
          <div className="flex items-center gap-2 text-xs font-bold text-ink mb-2">
            <Tag className="size-4 text-gold-dark" />
            <span>Available Promotional Offers</span>
          </div>
          <ul className="space-y-1.5 text-xs text-ink/90">
            <li className="flex items-start gap-1.5">
              <span className="font-bold text-gold-dark">•</span>
              <span>
                <strong>WELCOME100:</strong> Flat ₹100 off on first purchase above ₹999.
              </span>
            </li>
            <li className="flex items-start gap-1.5">
              <span className="font-bold text-gold-dark">•</span>
              <span>
                <strong>Free Shipping:</strong> Automatic free express delivery for orders ₹999+.
              </span>
            </li>
            <li className="flex items-start gap-1.5">
              <span className="font-bold text-gold-dark">•</span>
              <span>
                <strong>FESTIVE20:</strong> Flat 20% off on orders above ₹1,999.
              </span>
            </li>
          </ul>
        </div>

        {/* Color Selection */}
        {availableColors.length > 0 ? (
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-ink mb-2">
              <span>Color: <span className="text-muted font-normal">{selectedVariant?.colorName}</span></span>
            </div>
            <div className="flex flex-wrap gap-2">
              {availableColors.map((col) => {
                const isSelected = selectedVariant?.colorName === col.name;
                return (
                  <button
                    key={col.name}
                    type="button"
                    onClick={() => handleColorSelect(col.name)}
                    className={cn(
                      "flex items-center gap-2 rounded-control border px-3 py-1.5 text-xs font-semibold transition-all",
                      isSelected
                        ? "border-gold bg-surface ring-1 ring-gold text-ink"
                        : "border-line bg-surface hover:border-gold/60 text-muted",
                    )}
                  >
                    <span
                      className="size-3.5 rounded-full border border-black/20"
                      style={{ backgroundColor: col.hex }}
                    />
                    <span>{col.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Size Selection */}
        {availableSizes.length > 0 ? (
          <div>
            <div className="flex items-center justify-between text-xs font-bold text-ink mb-2">
              <span>Select Size</span>
              <span className="text-[11px] text-gold-dark font-semibold">Standard Fit</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {availableSizes.map((sz) => {
                const isSelected = selectedVariant?.size === sz;
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => handleSizeSelect(sz)}
                    className={cn(
                      "min-w-12 rounded-control border px-3.5 py-2 text-xs font-bold transition-all",
                      isSelected
                        ? "border-gold bg-primary text-ink shadow-xs"
                        : "border-line bg-surface hover:border-gold text-ink",
                    )}
                  >
                    {sz}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Delivery PIN Code Checker */}
        <div className="rounded-2xl border border-line bg-white/95 p-5 shadow-soft">
          <div className="flex items-center gap-2 text-xs font-bold text-ink mb-2">
            <MapPin className="size-4 text-gold-dark" />
            <span>Delivery &amp; Serviceability</span>
          </div>
          <form onSubmit={handleCheckPincode} className="flex gap-2 max-w-sm">
            <input
              type="text"
              value={pincode}
              onChange={(e) => setPincode(e.target.value.slice(0, 6))}
              placeholder="Enter 6-digit delivery PIN"
              className="flex-1 rounded-control border border-line bg-page px-3 py-2 text-xs font-medium text-ink focus:border-gold focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-control bg-ink px-4 py-2 text-xs font-bold text-white hover:bg-black transition-colors"
            >
              Check
            </button>
          </form>
          {deliveryStatus ? (
            <p className={cn("mt-2 text-xs font-semibold", deliveryStatus.includes("Delivery") ? "text-success" : "text-danger")}>
              {deliveryStatus}
            </p>
          ) : (
            <p className="mt-2 text-[11px] text-muted">
              Fast delivery to Bengaluru, Mumbai, Delhi, Chennai, Kolkata &amp; all major PIN codes.
            </p>
          )}
        </div>

        {/* Highlights */}
        {product.highlights && product.highlights.length > 0 ? (
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-2">Product Highlights</h3>
            <ul className="space-y-1.5 text-xs text-ink/90">
              {product.highlights.map((h, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Check className="size-3.5 text-gold-dark shrink-0 mt-0.5" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {/* Specifications Table */}
        {product.specifications ? (
          <div className="border-t border-line pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-3">Specifications</h3>
            <div className="rounded-card border border-line bg-surface overflow-hidden">
              <table className="w-full text-xs text-left">
                <tbody className="divide-y divide-line">
                  {Object.entries(product.specifications).map(([key, val]) => (
                    <tr key={key} className="hover:bg-page/50">
                      <td className="w-1/3 p-3 font-semibold text-muted bg-page/40">{key}</td>
                      <td className="p-3 text-ink font-medium">{val}</td>
                    </tr>
                  ))}
                  <tr className="hover:bg-page/50">
                    <td className="w-1/3 p-3 font-semibold text-muted bg-page/40">Country of Origin</td>
                    <td className="p-3 text-ink font-medium">{product.countryOfOrigin}</td>
                  </tr>
                  <tr className="hover:bg-page/50">
                    <td className="w-1/3 p-3 font-semibold text-muted bg-page/40">SKU Identifier</td>
                    <td className="p-3 text-ink font-mono text-[11px]">{selectedVariant?.sku}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* Description */}
        {product.description ? (
          <div className="border-t border-line pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted mb-2">Description</h3>
            <p className="text-xs leading-6 text-muted">{product.description}</p>
          </div>
        ) : null}
      </div>

      {/* Mobile Sticky Bottom Action Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-40 flex border-t border-line bg-white p-2.5 shadow-2xl sm:hidden">
        <button
          type="button"
          disabled={!inStock}
          onClick={handleAddToCart}
          className="flex-1 rounded-full bg-gold py-3 text-xs font-bold text-charcoal mr-2 disabled:opacity-50 shadow-sm"
        >
          ADD TO CART
        </button>
        <button
          type="button"
          disabled={!inStock}
          onClick={handleBuyNow}
          className="flex-1 rounded-full bg-[#17191F] py-3 text-xs font-bold text-white disabled:opacity-50 shadow-sm"
        >
          BUY NOW
        </button>
      </div>
    </div>
  );
}
