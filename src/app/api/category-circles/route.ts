import { apiSuccess, handleApiError } from "@/lib/utils/api";
import { categoryCirclesService } from "@/lib/catalog/category-circles-service";
import { DEFAULT_CATEGORY_CIRCLES } from "@/lib/catalog/category-circles-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const circles = await categoryCirclesService.findMany({ isActive: true });
    const items = circles.length > 0 ? circles : DEFAULT_CATEGORY_CIRCLES;
    return apiSuccess({ items });
  } catch (error) {
    return handleApiError(error);
  }
}
