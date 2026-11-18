import { getCategoryTree } from "@/lib/catalog/queries";
import { apiSuccess, handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function GET() {
  try {
    const items = await getCategoryTree();
    return apiSuccess({ items });
  } catch (error) {
    return handleApiError(error);
  }
}
