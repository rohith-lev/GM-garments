"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { Layers, ShoppingBag, ArrowRight, Sparkles, Flame, Check } from "lucide-react";
import { useCart } from "@/components/cart/cart-context";
import { useToast } from "@/components/ui/toast";

export type HomeComboData = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  comboPricePaise: number | null;
  discountPercent: number | null;
  items: Array<{
    id: string;
    productId: string;
    variantId: string;
    quantity: number;
    productName: string;
    variantLabel: string;
    pricePaise: number;
    mrpPaise: number;
    imageUrl: string;
    sku: string;
  }>;
};

export function HomeCombosStrip({ combos }: { combos: HomeComboData[] }) {
  const { addItem } = useCart();
  const { toast } = useToast();
  const [addedComboId, setAddedComboId] = React.useState<string | null>(null);

  if (!combos || combos.length === 0) return null;

  const handleAddCombo = (combo: HomeComboData) => {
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

    setAddedComboId(combo.id);
    toast({
      title: "Combo Added to Cart!",
      description: `${combo.title} (${combo.items.length} items) added at bundle savings.`,
      variant: "success",
    });
    setTimeout(() => setAddedComboId(null), 2500);
  };

  return (
    <section className="container-page py-6">
      <div className="rounded-2xl border border-lime-soft bg-gradient-to-b from-white to-lime-light p-5 md:p-8 shadow-soft space-y-6">
        {/* Strip Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-gold-soft pb-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-full bg-gold text-charcoal shadow-xs">
              <Flame className="size-5 text-charcoal animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-charcoal sm:text-2xl">
                  Super Saver Combo Bundles
                </h2>
                <span className="rounded bg-rose-500 px-2 py-0.5 text-[10px] font-black uppercase text-white tracking-wide">
                  UP TO 50% OFF
                </span>
              </div>
              <p className="text-xs text-muted">
                Pre-matched surplus garment sets at direct factory bundle discounts.
              </p>
            </div>
          </div>

          <Link
            href="/offers"
            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full bg-charcoal px-4 py-2 text-xs font-bold text-white hover:bg-gold hover:text-charcoal transition-all shadow-xs"
          >
            <span>VIEW ALL OFFERS &amp; COMBOS</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        {/* Combo Cards Grid */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {combos.map((combo) => {
            const rawMrpPaise = combo.items.reduce(
              (acc, it) => acc + (it.mrpPaise > 0 ? it.mrpPaise : it.pricePaise) * it.quantity,
              0,
            );
            const bundlePricePaise =
              combo.comboPricePaise ??
              Math.round(rawMrpPaise * (1 - (combo.discountPercent || 0) / 100));
            const totalMrpPaise = Math.max(rawMrpPaise, bundlePricePaise);
            const savingsPaise = Math.max(0, totalMrpPaise - bundlePricePaise);
            const savingsPercent = totalMrpPaise > 0 ? Math.round((savingsPaise / totalMrpPaise) * 100) : 0;

            return (
              <div
                key={combo.id}
                className="flex flex-col justify-between rounded-xl border border-line bg-white p-5 shadow-sm transition-all hover:border-gold hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded bg-gold px-2.5 py-0.5 text-[10px] font-black uppercase text-charcoal tracking-wide">
                        SAVE {savingsPercent}%
                      </span>
                      <h3 className="mt-2 text-base font-bold text-charcoal line-clamp-1">
                        {combo.title}
                      </h3>
                      {combo.description && (
                        <p className="mt-1 text-xs text-muted line-clamp-2">
                          {combo.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Bundled Items Images */}
                  <div className="mt-4 rounded-lg bg-page p-3 border border-line/60">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted mb-2">
                      Includes {combo.items.length} items in package:
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      {combo.items.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2 rounded bg-white p-1.5 border border-line text-xs"
                        >
                          <div className="relative size-11 shrink-0 overflow-hidden rounded bg-page">
                            <Image
                              src={item.imageUrl}
                              alt={item.productName}
                              fill
                              className="object-cover"
                              sizes="44px"
                            />
                          </div>
                          <div className="text-[11px] pr-1">
                            <p className="font-bold text-charcoal line-clamp-1 max-w-[130px]">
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
                <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-line/60 pt-3">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-xl font-black text-charcoal">
                        ₹{Math.round(bundlePricePaise / 100).toLocaleString("en-IN")}
                      </span>
                      <span className="text-xs text-muted line-through">
                        ₹{Math.round(totalMrpPaise / 100).toLocaleString("en-IN")}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-emerald-700">
                      You save ₹{Math.round(savingsPaise / 100).toLocaleString("en-IN")} ({savingsPercent}% OFF)
                    </span>
                  </div>

                  <button
                    onClick={() => handleAddCombo(combo)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-full bg-gold px-5 py-2.5 text-xs font-black text-charcoal shadow-xs hover:bg-gold-dark transition-transform active:scale-95 cursor-pointer"
                  >
                    {addedComboId === combo.id ? (
                      <>
                        <Check className="size-3.5" />
                        <span>ADDED TO CART!</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="size-3.5" />
                        <span>ADD COMBO TO CART</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

