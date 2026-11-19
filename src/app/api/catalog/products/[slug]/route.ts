import { getRelatedProducts, getStorefrontProduct } from "@/lib/catalog/queries";
import { apiSuccess, handleApiError } from "@/lib/utils/api";
import { NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const product = await getStorefrontProduct(slug);

    if (!product) throw new NotFoundError("Product not found.");

    const related = await getRelatedProducts(product.id, product.category.id);
    return apiSuccess({ product, related });
  } catch (error) {
    return handleApiError(error);
  }
}
