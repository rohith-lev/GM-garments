import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/session";
import {
  CustomerDetailClient,
  type CustomerDetailData,
} from "@/components/admin/customer-detail-client";

export const metadata: Metadata = {
  title: "Customer Profile",
};

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function AdminCustomerDetailPage({ params }: Props) {
  await requireAdmin("customers.view");
  const { id } = await params;

  const customer = await prisma.user.findFirst({
    where: { id, role: "CUSTOMER" },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      isActive: true,
      emailVerifiedAt: true,
      phoneVerifiedAt: true,
      createdAt: true,
      updatedAt: true,
      addresses: {
        where: { deletedAt: null },
        orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
      },
      orders: {
        where: { status: { not: "PENDING_PAYMENT" } },
        orderBy: { createdAt: "desc" },
        include: {
          items: {
            select: {
              id: true,
              productName: true,
              variantLabel: true,
              sku: true,
              quantity: true,
              unitPricePaise: true,
              totalPaise: true,
            },
          },
          payments: {
            select: { provider: true, status: true, amountPaise: true },
            take: 1,
          },
        },
      },
      _count: {
        select: { wishlist: true, reviews: true },
      },
    },
  });

  if (!customer) {
    notFound();
  }

  const validOrders = customer.orders.filter((o) => o.status !== "CANCELLED");
  const totalSpentPaise = validOrders.reduce((acc, o) => acc + o.totalPaise, 0);

  const data: CustomerDetailData = {
    id: customer.id,
    name: customer.name || customer.addresses[0]?.fullName || "Guest Customer",
    email: customer.email,
    phone: customer.phone,
    isActive: customer.isActive,
    phoneVerifiedAt: customer.phoneVerifiedAt?.toISOString() ?? null,
    emailVerifiedAt: customer.emailVerifiedAt?.toISOString() ?? null,
    createdAt: customer.createdAt.toISOString(),
    updatedAt: customer.updatedAt.toISOString(),
    wishlistCount: customer._count.wishlist,
    reviewCount: customer._count.reviews,
    orderCount: customer.orders.length,
    totalSpentPaise,
    avgOrderValuePaise: validOrders.length > 0 ? Math.round(totalSpentPaise / validOrders.length) : 0,
    addresses: customer.addresses.map((a) => ({
      id: a.id,
      fullName: a.fullName,
      phone: a.phone,
      line1: a.line1,
      line2: a.line2,
      city: a.city,
      state: a.state,
      pinCode: a.pinCode,
      type: a.type,
      isDefault: a.isDefault,
    })),
    orders: customer.orders.map((o) => ({
      id: o.id,
      number: o.number,
      status: o.status,
      subtotalPaise: o.subtotalPaise,
      taxPaise: o.taxPaise,
      shippingPaise: o.shippingPaise,
      couponDiscountPaise: o.couponDiscountPaise,
      totalPaise: o.totalPaise,
      trackingNumber: o.trackingNumber,
      carrier: o.carrier,
      createdAt: o.createdAt.toISOString(),
      paymentStatus: o.payments[0]?.status ?? null,
      paymentProvider: o.payments[0]?.provider ?? null,
      items: o.items,
    })),
  };

  return (
    <div className="mx-auto max-w-6xl">
      <CustomerDetailClient initialData={data} />
    </div>
  );
}

