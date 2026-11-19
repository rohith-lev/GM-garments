import type { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const placement = searchParams.get("placement") || "HOME_HERO";

    const now = new Date();
    const banners = await prisma.banner.findMany({
      where: {
        placement: placement as any,
        isActive: true,
        startsAt: { lte: now },
        endsAt: { gte: now },
      },
      orderBy: [{ priority: "desc" }, { position: "asc" }],
    });

    return apiSuccess({ banners });
  } catch (error) {
    return handleApiError(error);
  }
}

