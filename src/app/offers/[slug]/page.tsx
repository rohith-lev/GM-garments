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
import { getActiveSerializedCombos } from "@/lib/catalog/combo-serializer";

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

export const revalidate = 60;

export default async function OfferSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const now = new Date();
  const [categoryTree, combo, offer, allOffers, serializedCombos, allCoupons] = await Promise.all([
    getCategoryTree(),
    prisma.comboOffer.findFirst({
      where: {
        slug,
        isActive: true,
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gte: now } }],
      },
      select: { id: true },
    }),
    prisma.offer.findFirst({
      where: {
        slug,
        isActive: true,
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gte: now } }],
      },
      select: { id: true },
    }),
    prisma.offer.findMany({
      where: {
        isActive: true,
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gte: now } }],
      },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      take: 6,
    }),
    getActiveSerializedCombos(6),
    prisma.coupon.findMany({
      where: {
        isActive: true,
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gte: now } }],
      },
      take: 6,
    }),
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

