"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Tag,
  Layers,
  Ticket,
  Copy,
  Check,
  ShoppingBag,
  ArrowRight,
  Sparkles,
  Percent,
  Clock,
  ShieldCheck,
  Plus,
} from "lucide-react";
import { useCart } from "@/components/cart/cart-context";
import { useToast } from "@/components/ui/toast";

type OfferItem = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  type: string;
  valuePercent: number | null;
  valuePaise: number | null;
  maxDiscountPaise: number | null;
  minCartPaise: number | null;
  startsAt: string;
  endsAt: string | null;
};

type ComboItem = {
  id: string;
  productId: string;
  variantId: string;
  quantity: number;
  productName: string;
  productSlug: string;
  variantLabel: string;
  pricePaise: number;
  mrpPaise: number;
  imageUrl: string;
  sku: string;
};

type ComboOffer = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  comboPricePaise: number | null;
  discountPercent: number | null;
  items: ComboItem[];
};

type CouponItem = {
  id: string;
  code: string;
  description: string | null;
  discountType: string;
  valuePercent: number | null;
  valuePaise: number | null;
  minCartPaise: number | null;
  maxDiscountPaise: number | null;
  endsAt: string | null;
};

export function OffersClientView({
  offers,
  combos,
  coupons,
}: {
  offers: OfferItem[];
  combos: ComboOffer[];
  coupons: CouponItem[];
}) {
  const { addItem } = useCart();
  const { toast } = useToast();
  const [copiedCode, setCopiedCode] = React.useState<string | null>(null);

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast({ title: `Coupon ${code} copied!`, description: "Apply at checkout for discount." });
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const handleAddComboToCart = (combo: ComboOffer) => {
    if (!combo.items.length) return;
    const totalUnits = combo.items.reduce((acc, it) => acc + it.quantity, 0) || 1;
    const discountPct = combo.discountPercent ?? 30;
    combo.items.forEach((item) => {
      addItem(
        {
          id: item.variantId,
          productId: item.productId,
          name: item.productName,
          brandName: "GM Surplus",
          sku: item.sku,
          size: item.variantLabel.split("•")[0]?.trim() || "M",
          colorName: item.variantLabel.split("•")[1]?.trim() || "Standard",
          pricePaise: Math.round(
            combo.comboPricePaise
              ? combo.comboPricePaise / totalUnits
              : item.pricePaise * (1 - discountPct / 100),
          ),
          mrpPaise: item.mrpPaise,
          imageUrl: item.imageUrl,
          maxStock: 25,
        },
        item.quantity,
      );
    });

    toast({
      title: "Combo Added to Cart!",
      description: `${combo.title} (${combo.items.length} items) added at special bundle price.`,
      variant: "success",
    });
  };

  return (
    <div className="container-page py-6 space-y-10">
      {/* Hero Header */}
      <div className="rounded-2xl border border-line bg-gradient-to-r from-[#101116] via-[#161820] to-[#101116] p-6 sm:p-10 text-white shadow-soft relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-10 -translate-y-10 size-64 rounded-full bg-gold/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gold/20 px-3 py-1 text-xs font-bold text-gold uppercase tracking-wider">
            <Sparkles className="size-3 text-gold" /> Tirupur Export Surplus Deals
          </span>
          <h1 className="mt-3 text-2xl font-black sm:text-4xl text-white">
            Exclusive Offers &amp; Multi-Pack Combos
          </h1>
          <p className="mt-2 text-xs text-white/70 sm:text-sm">
            Save up to 60% on direct factory surplus collections. Bundle and save with our curated combo packs, and apply instant discount coupons.
          </p>
        </div>
      </div>

      {/* SECTION 1: COMBO SAVINGS BUNDLES */}
      <section id="combos" className="space-y-4 scroll-mt-24">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="grid size-7 place-items-center rounded-full bg-gold text-charcoal">
              <Layers className="size-4" />
            </div>
            <div>
              <h2 className="text-lg font-black text-charcoal sm:text-xl">Super Saver Combo Bundles</h2>
              <p className="text-xs text-muted">Curated packs designed for maximum savings</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {combos.map((combo) => {
            const totalMrpPaise = combo.items.reduce((acc, it) => acc + it.mrpPaise * it.quantity, 0);
            const bundlePricePaise =
              combo.comboPricePaise ||
              Math.round(totalMrpPaise * (1 - (combo.discountPercent || 25) / 100));
            const savingsPaise = Math.max(0, totalMrpPaise - bundlePricePaise);
            const savingsPercent = totalMrpPaise > 0 ? Math.round((savingsPaise / totalMrpPaise) * 100) : 0;

            return (
              <div
                key={combo.id}
                className="group relative flex flex-col justify-between rounded-2xl border border-line bg-surface p-5 shadow-soft transition-all hover:border-gold hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-block rounded bg-gold px-2 py-0.5 text-[11px] font-black uppercase text-charcoal">
                        SAVE {savingsPercent}%
                      </span>
                      <h3 className="mt-2 text-base font-bold text-charcoal group-hover:text-gold-dark transition-colors">
                        {combo.title}
                      </h3>
                      {combo.description && (
                        <p className="mt-1 text-xs text-muted line-clamp-2">{combo.description}</p>
                      )}
                    </div>
                  </div>

                  {/* Included Items Thumbnails */}
                  <div className="mt-4 rounded-xl border border-line/60 bg-page/70 p-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted mb-2">
                      Bundle Includes ({combo.items.length} items):
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {combo.items.map((item, idx) => (
                        <div key={idx} className="flex items-center gap-2 rounded bg-surface p-1.5 border border-line">
                          <div className="relative size-12 shrink-0 overflow-hidden rounded bg-page">
                            <Image
                              src={item.imageUrl}
                              alt={item.productName}
                              fill
                              className="object-cover"
                              sizes="48px"
                            />
                          </div>
                          <div className="text-[11px] pr-2">
                            <p className="font-bold text-charcoal line-clamp-1 max-w-[140px]">
                              {item.productName}
                            </p>
                            <p className="text-[10px] text-muted">{item.variantLabel}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Price and CTA */}
                <div className="mt-5 flex items-center justify-between border-t border-line/60 pt-4">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-xl font-black text-charcoal">
                        ₹{Math.round(bundlePricePaise / 100)}
                      </span>
                      <span className="text-xs text-muted line-through">
                        ₹{Math.round(totalMrpPaise / 100)}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700">
                      You save ₹{Math.round(savingsPaise / 100)}
                    </span>
                  </div>

                  <button
                    onClick={() => handleAddComboToCart(combo)}
                    className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-xs font-black uppercase text-charcoal shadow-sm transition-transform hover:scale-105 hover:bg-gold-dark active:scale-95"
                  >
                    <ShoppingBag className="size-4" />
                    <span>ADD COMBO TO CART</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* SECTION 2: PROMOTIONAL OFFERS */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="grid size-7 place-items-center rounded-full bg-charcoal text-white">
            <Tag className="size-4" />
          </div>
          <div>
            <h2 className="text-lg font-black text-charcoal sm:text-xl">Storewide Promotions</h2>
            <p className="text-xs text-muted">Automatic discounts applied right in your cart</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {offers.map((offer) => (
            <div
              key={offer.id}
              className="flex flex-col justify-between rounded-xl border border-line bg-surface p-4 shadow-soft"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="rounded bg-gold-soft px-2 py-0.5 text-[10px] font-bold uppercase text-charcoal">
                    {offer.type.replace(/_/g, " ")}
                  </span>
                  <Sparkles className="size-3.5 text-gold-dark" />
                </div>
                <h3 className="mt-2 text-sm font-bold text-charcoal">{offer.title}</h3>
                <p className="mt-1 text-xs text-muted line-clamp-2">
                  {offer.description ||
                    (offer.type === "PERCENT"
                      ? `Enjoy ${offer.valuePercent}% off automatically applied.`
                      : offer.type === "FLAT"
                        ? `Flat ₹${Math.round((offer.valuePaise || 0) / 100)} off.`
                        : "Special promotional discount applied at checkout.")}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-line/60 flex items-center justify-between text-xs">
                <span className="text-[11px] text-muted">
                  {offer.minCartPaise ? `Min order ₹${Math.round(offer.minCartPaise / 100)}` : "No min spend"}
                </span>
                <Link
                  href="/products"
                  className="font-bold text-charcoal hover:text-gold-dark inline-flex items-center gap-1"
                >
                  <span>Shop</span> <ArrowRight className="size-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 3: AVAILABLE COUPON CODES */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="grid size-7 place-items-center rounded-full bg-purple-600 text-white">
            <Ticket className="size-4" />
          </div>
          <div>
            <h2 className="text-lg font-black text-charcoal sm:text-xl">Coupon Codes</h2>
            <p className="text-xs text-muted">Click any code to copy and apply at checkout</p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {coupons.map((coupon) => {
            const isCopied = copiedCode === coupon.code;
            return (
              <div
                key={coupon.id}
                className="relative rounded-xl border border-dashed border-purple-300 bg-purple-50/50 p-4 transition-all hover:bg-purple-50"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm font-bold tracking-wider text-purple-900 bg-white px-2.5 py-1 rounded border border-purple-200 shadow-xs">
                    {coupon.code}
                  </span>
                  <button
                    onClick={() => handleCopyCode(coupon.code)}
                    className="inline-flex items-center gap-1 rounded bg-purple-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-purple-700 transition-colors"
                  >
                    {isCopied ? (
                      <>
                        <Check className="size-3" />
                        <span>COPIED</span>
                      </>
                    ) : (
                      <>
                        <Copy className="size-3" />
                        <span>COPY</span>
                      </>
                    )}
                  </button>
                </div>

                <p className="mt-2 text-xs font-semibold text-charcoal">
                  {coupon.discountType === "PERCENT"
                    ? `Get ${coupon.valuePercent}% OFF`
                    : `Get Flat ₹${Math.round((coupon.valuePaise || 0) / 100)} OFF`}
                  {coupon.maxDiscountPaise && ` up to ₹${Math.round(coupon.maxDiscountPaise / 100)}`}
                </p>

                <p className="mt-1 text-[11px] text-muted">
                  {coupon.description ||
                    (coupon.minCartPaise
                      ? `Valid on cart total above ₹${Math.round(coupon.minCartPaise / 100)}.`
                      : "Valid on all orders.")}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

