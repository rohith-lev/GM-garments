import type { NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { generateOfferBanner } from "@/lib/banners/generate-banner";

export const runtime = "nodejs";

const generateBannerSchema = z.object({
  title: z.string().trim().min(2, "Title is required to generate banner.").max(120),
  discount: z.string().trim().max(80).optional(),
  subtitle: z.string().trim().max(160).optional(),
  code: z.string().trim().max(40).optional(),
  slug: z
    .string()
    .trim()
    .max(60)
    .regex(/^[a-zA-Z0-9_-]*$/)
    .optional(),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "offers.manage");
    await consumeRateLimit({
      key: `admin:banner:generate:${actor.id}`,
      limit: 20,
      windowSeconds: 60,
    });

    const body = await readJson(request);
    const parsed = generateBannerSchema.safeParse(body);
    if (!parsed.success) {
      return handleApiError(parsed.error);
    }

    const bannerUrl = await generateOfferBanner(parsed.data);

    return apiSuccess({ url: bannerUrl });
  } catch (error) {
    return handleApiError(error);
  }
}
