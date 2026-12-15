import type { NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { writeAuditLog } from "@/lib/admin/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const patchCustomerSchema = z.object({
  isActive: z.boolean(),
});

export async function GET(request: NextRequest, { params }: Params) {
  try {
    await requireAdminActor(request, "customers.view");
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
          take: 50,
        },
        orders: {
          where: { status: { not: "PENDING_PAYMENT" } },
          orderBy: { createdAt: "desc" },
          take: 100,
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

    if (!customer) throw new NotFoundError("Customer not found.");

    const validOrders = customer.orders.filter((o) => o.status !== "CANCELLED");
    const totalSpentPaise = validOrders.reduce((acc, o) => acc + o.totalPaise, 0);

    return apiSuccess({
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
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "customers.manage");
    const { id } = await params;
    const body = await readJson(request);
    const parsed = patchCustomerSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const existing = await prisma.user.findFirst({
      where: { id, role: "CUSTOMER" },
      select: { id: true, isActive: true, name: true },
    });

    if (!existing) throw new NotFoundError("Customer not found.");

    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: { isActive: parsed.data.isActive },
        select: { id: true, isActive: true },
      });

      if (!parsed.data.isActive) {
        await tx.session.deleteMany({
          where: { userId: id },
        });
      }

      return user;
    });

    await writeAuditLog({
      actorId: actor.id,
      action: "customer.status_changed",
      entityType: "User",
      entityId: id,
      before: { isActive: existing.isActive },
      after: { isActive: updated.isActive },
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    revalidatePath("/admin/customers");
    revalidatePath(`/admin/customers/${id}`);

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}

