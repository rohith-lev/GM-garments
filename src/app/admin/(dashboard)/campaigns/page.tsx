import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { requireAdminPage } from "@/lib/auth/session";
import { env } from "@/lib/env";
import {
  SmsCampaignsClient,
  type CampaignCustomer,
  type CampaignOffer,
  type CampaignProduct,
} from "@/components/admin/sms-campaigns-client";

export const metadata: Metadata = {
  title: "SMS Campaigns",
};

export const dynamic = "force-dynamic";

export default async function AdminCampaignsPage() {
  await requireAdminPage("customers.view");

  const [rawCustomers, rawProducts, rawOffers] = await Promise.all([
    prisma.user.findMany({
      where: { role: "CUSTOMER", isActive: true, phone: { not: null } },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        orders: {
          where: { status: { notIn: ["CANCELLED", "PENDING_PAYMENT"] } },
          select: { totalPaise: true },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.product.findMany({
      where: { status: "PUBLISHED", isDeleted: false },
      select: {
        id: true,
        name: true,
        slug: true,
        minPricePaise: true,
        maxMrpPaise: true,
      },
      orderBy: { createdAt: "desc" },
      take: 25,
    }),
    prisma.offer.findMany({
      where: { isActive: true },
      select: {
        id: true,
        title: true,
        slug: true,
        code: true,
        type: true,
        valuePercent: true,
        valuePaise: true,
      },
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      take: 20,
    }),
  ]);

  const customers: CampaignCustomer[] = rawCustomers
    .filter((c) => Boolean(c.phone))
    .map((c) => ({
      id: c.id,
      name: c.name || "Customer",
      phone: c.phone!,
      email: c.email,
      orderCount: c.orders.length,
      totalSpentPaise: c.orders.reduce((acc, o) => acc + o.totalPaise, 0),
    }));

  const recentProducts: CampaignProduct[] = rawProducts;

  const activeOffers: CampaignOffer[] = rawOffers.map((o) => ({
    id: o.id,
    title: o.title,
    slug: o.slug,
    code: o.code,
    discountLabel:
      o.type === "PERCENT" && o.valuePercent
        ? `${o.valuePercent}% OFF`
        : o.type === "FLAT" && o.valuePaise
        ? `₹${Math.round(o.valuePaise / 100)} OFF`
        : o.type.replace(/_/g, " "),
  }));

  return (
    <div className="mx-auto max-w-6xl">
      <SmsCampaignsClient
        customers={customers}
        recentProducts={recentProducts}
        activeOffers={activeOffers}
        isSmsPaused={env.PAUSE_OTP_SMS}
        storeUrl={env.NEXT_PUBLIC_APP_URL}
      />
    </div>
  );
}

