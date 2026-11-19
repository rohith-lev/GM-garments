import type { NextRequest } from "next/server";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError } from "@/lib/utils/api";
import { AppError } from "@/lib/utils/errors";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    await requireAdminActor(request, "catalog.manage");

    const contentType = request.headers.get("content-type") || "";
    if (!contentType.includes("multipart/form-data")) {
      throw new AppError(400, "INVALID_CONTENT_TYPE", "Expected multipart/form-data");
    }

    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const productId = (formData.get("productId") as string | null)?.trim() || null;
    const altText = (formData.get("altText") as string | null)?.trim() || "Product image";

    if (!file || typeof file === "string") {
      throw new AppError(400, "MISSING_FILE", "No file uploaded");
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeType = file.type || "image/webp";
    const format = mimeType.split("/")[1] || "webp";

    if (buffer.length > 5 * 1024 * 1024) {
      throw new AppError(400, "FILE_TOO_LARGE", "Image file exceeds 5MB limit");
    }

    // If productId is provided, attach to product directly
    let createdImage;
    if (productId) {
      createdImage = await prisma.productImage.create({
        data: {
          productId,
          publicId: "", // will update with id
          format,
          width: 1000,
          height: 1000,
          altText,
          data: buffer,
          mimeType,
          isPrimary: false,
        },
      });

      // Update publicId to point directly to /api/images/[id]
      createdImage = await prisma.productImage.update({
        where: { id: createdImage.id },
        data: { publicId: `/api/images/${createdImage.id}` },
      });
    }

    return apiSuccess(
      {
        id: createdImage?.id || null,
        url: createdImage ? `/api/images/${createdImage.id}` : null,
        format,
        sizeBytes: buffer.length,
        mimeType,
      },
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}

