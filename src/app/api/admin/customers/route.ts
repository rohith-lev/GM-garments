import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "customers.view");

    const { searchParams } = request.nextUrl;
    const q = searchParams.get("q")?.trim() || "";
    const status = searchParams.get("status") || "all";
    const sort = searchParams.get("sort") || "newest";
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const perPage = Math.min(100, Math.max(1, Number(searchParams.get("perPage")) || 25));

    const where: Prisma.UserWhereInput = {
      role: "CUSTOMER",
      ...(status === "active" ? { isActive: true } : status === "inactive" ? { isActive: false } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { phone: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              {
                addresses: {
                  some: {
                    deletedAt: null,
                    OR: [
                      { city: { contains: q, mode: "insensitive" } },
                      { pinCode: { contains: q } },
                      { fullName: { contains: q, mode: "insensitive" } },
                    ],
                  },
                },
              },
            ],
          }
        : {}),
    };

    const rawCustomers = await prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isActive: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
        createdAt: true,
        addresses: {
          where: { deletedAt: null },
          orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
          select: {
            id: true,
            fullName: true,
            city: true,
            state: true,
            pinCode: true,
            isDefault: true,
          },
        },
        orders: {
          where: { status: { not: "PENDING_PAYMENT" } },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            number: true,
            status: true,
            totalPaise: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const enriched = rawCustomers.map((c) => {
      const validOrders = c.orders.filter((o) => o.status !== "CANCELLED");
      const totalSpentPaise = validOrders.reduce((acc, o) => acc + o.totalPaise, 0);
      const primaryAddr = c.addresses[0] ?? null;

      return {
        id: c.id,
        name: c.name || primaryAddr?.fullName || "Guest Customer",
        email: c.email,
        phone: c.phone,
        isActive: c.isActive,
        isVerified: Boolean(c.phoneVerifiedAt || c.emailVerifiedAt),
        createdAt: c.createdAt.toISOString(),
        addressCount: c.addresses.length,
        primaryLocation: primaryAddr ? `${primaryAddr.city}, ${primaryAddr.state} - ${primaryAddr.pinCode}` : null,
        orderCount: c.orders.length,
        totalSpentPaise,
        lastOrderNumber: c.orders[0]?.number ?? null,
        lastOrderAt: c.orders[0]?.createdAt.toISOString() ?? null,
      };
    });

    enriched.sort((a, b) => {
      switch (sort) {
        case "spent-desc":
          return b.totalSpentPaise - a.totalSpentPaise;
        case "orders-desc":
          return b.orderCount - a.orderCount;
        case "name-asc":
          return a.name.localeCompare(b.name);
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });

    const total = enriched.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const items = enriched.slice((page - 1) * perPage, page * perPage);

    const summary = {
      totalCustomers: total,
      activeCustomers: enriched.filter((c) => c.isActive).length,
      customersWithOrders: enriched.filter((c) => c.orderCount > 0).length,
      totalRevenuePaise: enriched.reduce((acc, c) => acc + c.totalSpentPaise, 0),
    };

    return apiSuccess({
      items,
      total,
      page,
      perPage,
      totalPages,
      summary,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

