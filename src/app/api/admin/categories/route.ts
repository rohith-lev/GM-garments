import type { NextRequest } from "next/server";

import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { createCategory } from "@/lib/catalog/admin";
import { assertSameOrigin } from "@/lib/security/origin";
import { categoryCreateSchema } from "@/lib/validation/catalog";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "products.view");

    const categories = await prisma.category.findMany({
      where: { isDeleted: false },
      select: {
        id: true,
        parentId: true,
        name: true,
        slug: true,
        path: true,
        description: true,
        iconName: true,
        position: true,
        isActive: true,
        showInNav: true,
        _count: {
          select: {
            products: { where: { isDeleted: false } },
            children: { where: { isDeleted: false } },
          },
        },
      },
      orderBy: [{ path: "asc" }, { position: "asc" }],
    });

    return apiSuccess({
      items: categories.map(({ _count, ...category }) => ({
        ...category,
        productCount: _count.products,
        childCount: _count.children,
      })),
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
    const parsed = categoryCreateSchema.safeParse(body);

    if (!parsed.success) return handleApiError(parsed.error);

    const category = await createCategory(parsed.data, actor);
    return apiSuccess({ id: category.id, slug: category.slug, path: category.path }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
