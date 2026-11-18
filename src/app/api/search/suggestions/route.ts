import type { NextRequest } from "next/server";

import { searchAdapter } from "@/lib/catalog/search";
import { imageUrl } from "@/lib/catalog/media";
import { consumeRateLimit, getRequestIp } from "@/lib/security/rate-limit";
import { hashIp } from "@/lib/utils/crypto";
import { suggestionQuerySchema } from "@/lib/validation/catalog";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const parsed = suggestionQuerySchema.safeParse({
      q: request.nextUrl.searchParams.get("q") ?? "",
    });

    if (!parsed.success) return handleApiError(parsed.error);

    const ip = getRequestIp(request);
    if (ip) {
      await consumeRateLimit({
        key: `search:suggest:${hashIp(ip)}`,
        limit: 90,
        windowSeconds: 60,
      });
    }

    const term = parsed.data.q;
    const result = await searchAdapter.suggestions(term);

    return apiSuccess({
      term,
      products: result.products.map((product) => ({
        ...product,
        imageUrl: product.imageUrl ? imageUrl(product.imageUrl, 120) : null,
      })),
      categories: result.categories,
      brands: result.brands,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
