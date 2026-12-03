import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCategoryTree } from "@/lib/catalog/queries";
import { StorefrontHeader } from "@/components/layout/storefront-header";
import { StorefrontFooter } from "@/components/layout/storefront-footer";
import { CategoryBar } from "@/components/layout/category-bar";
import { Sparkles, Layers, ShieldCheck, ArrowLeft } from "lucide-react";
import { OffersClientView } from "@/components/offers/offers-client-view";
import { imageUrl } from "@/lib/catalog/media";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const combo = await prisma.comboOffer.findUnique({ where: { slug } });
  if (combo) {
    return {
      title: `${combo.title} | GM Garments Combo Deal`,
      description: combo.description || "Exclusive surplus combo deal at GM Garments.",
    };
  }
  const offer = await prisma.offer.findUnique({ where: { slug } });
  if (offer) {
    return {
      title: `${offer.title} | GM Garments Special Offer`,
      description: offer.description || "Special promotional offer at GM Garments.",
    };
  }
  return { title: "Special Deal | GM Garments" };
}

export const dynamic = "force-dynamic";

export default async function OfferSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [categoryTree, combo, offer, allOffers, allCombos, allCoupons] = await Promise.all([
    getCategoryTree(),
    prisma.comboOffer.findUnique({
      where: { slug },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                slug: true,
                minPricePaise: true,
                maxMrpPaise: true,
                images: { take: 1, select: { publicId: true } },
              },
            },
            variant: true,
          },
        },
      },
    }),
    prisma.offer.findUnique({ where: { slug } }),
    prisma.offer.findMany({ where: { isActive: true }, take: 6 }),
    prisma.comboOffer.findMany({
      where: { isActive: true },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                slug: true,
                minPricePaise: true,
                maxMrpPaise: true,
                images: { take: 1, select: { publicId: true } },
              },
            },
            variant: true,
          },
        },
      },
      take: 6,
    }),
    prisma.coupon.findMany({ where: { isActive: true }, take: 6 }),
  ]);

  if (!combo && !offer) {
    notFound();
  }

  const serializedOffers = allOffers.map((o) => ({
    id: o.id,
    title: o.title,
    slug: o.slug,
    description: o.description,
    type: o.type,
    valuePercent: o.valuePercent,
    valuePaise: o.valuePaise,
    maxDiscountPaise: o.maxDiscountPaise,
    minCartPaise: o.minCartPaise,
    startsAt: o.startsAt.toISOString(),
    endsAt: o.endsAt ? o.endsAt.toISOString() : null,
  }));

  const serializedCombos = allCombos.map((c) => ({
    id: c.id,
    title: c.title,
    slug: c.slug,
    description: c.description,
    comboPricePaise: c.comboPricePaise,
    discountPercent: c.discountPercent,
    items: c.items.map((it) => ({
      id: it.id,
      productId: it.productId,
      variantId: it.variantId || (it.variant ? it.variant.id : it.productId),
      quantity: it.quantity,
      productName: it.product.name,
      productSlug: it.product.slug,
      variantLabel: it.variant ? `${it.variant.size || "M"} • ${it.variant.colorName || "Pure"}` : "Standard",
      pricePaise: it.variant ? it.variant.pricePaise : it.product.minPricePaise,
      mrpPaise: it.product.maxMrpPaise,
      imageUrl: imageUrl(it.product.images[0]?.publicId, 240),
      sku: it.variant?.sku || `SKU-${it.productId.slice(0, 8)}`,
    })),
  }));

  const serializedCoupons = allCoupons.map((c) => ({
    id: c.id,
    code: c.code,
    description: c.description,
    discountType: c.discountType,
    valuePercent: c.valuePercent,
    valuePaise: c.valuePaise,
    minCartPaise: c.minCartPaise,
    maxDiscountPaise: c.maxDiscountPaise,
    endsAt: c.endsAt ? c.endsAt.toISOString() : null,
  }));

  return (
    <div className="min-h-screen bg-page flex flex-col">
      <StorefrontHeader />
      <CategoryBar categories={categoryTree} />

      <main className="flex-1 pb-24 md:pb-16 w-full max-w-full overflow-x-hidden">
        <div className="container-page pt-4">
          <Link
            href="/offers"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-charcoal transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to All Offers &amp; Combos</span>
          </Link>
        </div>

        <OffersClientView
          offers={serializedOffers}
          combos={serializedCombos}
          coupons={serializedCoupons}
        />
      </main>

      <StorefrontFooter />
    </div>
  );
}

