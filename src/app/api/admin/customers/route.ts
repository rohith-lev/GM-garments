import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { apiSuccess, handleApiError } from "@/lib/utils/api";
import { parsePagination } from "@/lib/utils/pagination";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "customers.view");

    const { searchParams } = request.nextUrl;
    const q = searchParams.get("q")?.trim() || "";
    const status = searchParams.get("status") || "all";
    const sort = searchParams.get("sort") || "newest";
    const { page, perPage, skip } = parsePagination(searchParams, { defaultPerPage: 25 });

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

    const useDbSort = sort === "newest" || sort === "name-asc";
    const dbOrderBy: Prisma.UserOrderByWithRelationInput =
      sort === "name-asc" ? { name: "asc" } : { createdAt: "desc" };

    const [
      totalCount,
      activeCount,
      withOrdersCount,
      revenueAgg,
      rawCustomers,
    ] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.count({ where: { ...where, isActive: true } }),
      prisma.user.count({
        where: { ...where, orders: { some: { status: { not: "PENDING_PAYMENT" } } } },
      }),
      prisma.order.aggregate({
        where: {
          user: where,
          status: { notIn: ["PENDING_PAYMENT", "CANCELLED"] },
        },
        _sum: { totalPaise: true },
      }),
      prisma.user.findMany({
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
            take: 10,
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
            take: 100,
            select: {
              id: true,
              number: true,
              status: true,
              totalPaise: true,
              createdAt: true,
            },
          },
        },
        orderBy: dbOrderBy,
        ...(useDbSort ? { skip, take: perPage } : { skip: 0, take: 500 }),
      }),
    ]);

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

    if (!useDbSort) {
      enriched.sort((a, b) => {
        if (sort === "spent-desc") return b.totalSpentPaise - a.totalSpentPaise;
        if (sort === "orders-desc") return b.orderCount - a.orderCount;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    }

    const total = totalCount;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const items = useDbSort ? enriched : enriched.slice(skip, skip + perPage);

    const summary = {
      totalCustomers: totalCount,
      activeCustomers: activeCount,
      customersWithOrders: withOrdersCount,
      totalRevenuePaise: revenueAgg._sum.totalPaise ?? 0,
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

