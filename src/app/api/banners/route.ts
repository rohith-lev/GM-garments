import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const placementSchema = z
  .enum(["HOME_HERO", "HOME_PROMO", "MEGA_MENU", "OFFER_PAGE"])
  .default("HOME_HERO");

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const placementParsed = placementSchema.safeParse(searchParams.get("placement") || undefined);
    if (!placementParsed.success) return handleApiError(placementParsed.error);

    const now = new Date();
    const banners = await prisma.banner.findMany({
      where: {
        placement: placementParsed.data,
        isActive: true,
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gte: now } }],
      },
      orderBy: [{ priority: "asc" }, { position: "asc" }],
    });

    return apiSuccess({ banners });
  } catch (error) {
    return handleApiError(error);
  }
}

