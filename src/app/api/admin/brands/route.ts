import type { NextRequest } from "next/server";

import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { createBrand } from "@/lib/catalog/admin";
import { assertSameOrigin } from "@/lib/security/origin";
import { brandCreateSchema } from "@/lib/validation/catalog";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "products.view");

    const brands = await prisma.brand.findMany({
      select: {
        id: true,
        name: true,
        slug: true,
        position: true,
        isActive: true,
        _count: { select: { products: true } },
      },
      orderBy: [{ position: "asc" }, { name: "asc" }],
    });

    return apiSuccess({
      items: brands.map(({ _count, ...brand }) => ({ ...brand, productCount: _count.products })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "catalog.manage");
    const body = await readJson(request);
    const parsed = brandCreateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const brand = await createBrand(parsed.data, actor);
    return apiSuccess({ id: brand.id, slug: brand.slug }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
