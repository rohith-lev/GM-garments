import type { NextRequest } from "next/server";

import { listStorefrontProducts } from "@/lib/catalog/queries";
import { productListQuerySchema } from "@/lib/validation/catalog";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { requestMeta } from "@/lib/security/request-meta";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const meta = requestMeta(request);
    await consumeRateLimit({
      key: `catalog:list:${meta.rateLimitKey}`,
      limit: 120,
      windowSeconds: 60,
    });
    const params = Object.fromEntries(request.nextUrl.searchParams.entries());
    const parsed = productListQuerySchema.safeParse(params);
    if (!parsed.success) return handleApiError(parsed.error);

    const result = await listStorefrontProducts(parsed.data);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
