import type { NextRequest } from "next/server";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { generateOfferBanner } from "@/lib/banners/generate-banner";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    await requireAdminActor(request, "offers.manage");
    const body = (await readJson(request)) as Record<string, any>;

    const title = String(body?.title || "").trim();
    if (!title) {
      return handleApiError(new Error("Title is required to generate banner"));
    }

    const bannerUrl = await generateOfferBanner({
      title,
      discount: body?.discount ? String(body.discount).trim() : undefined,
      subtitle: body?.subtitle ? String(body.subtitle).trim() : undefined,
      code: body?.code ? String(body.code).trim() : undefined,
      slug: body?.slug ? String(body.slug).trim() : undefined,
    });

    return apiSuccess({ url: bannerUrl });
  } catch (error) {
    return handleApiError(error);
  }
}
