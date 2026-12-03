import type { NextRequest } from "next/server";
import { promises as fs } from "fs";
import path from "path";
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
    const rawVariantId = (formData.get("variantId") as string | null)?.trim() || null;
    const rawColorName = (formData.get("colorName") as string | null)?.trim() || null;

    if (!file || typeof file === "string") {
      throw new AppError(400, "MISSING_FILE", "No file uploaded");
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const ALLOWED_MIME_TYPES: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/jpg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
    };

    const mimeType = file.type?.toLowerCase() || "";
    const format = ALLOWED_MIME_TYPES[mimeType];

    if (!format) {
      throw new AppError(400, "INVALID_FILE_TYPE", "Only JPEG, PNG, and WebP images are allowed.");
    }

    if (buffer.length > 8 * 1024 * 1024) {
      throw new AppError(400, "FILE_TOO_LARGE", "Image file exceeds 8MB limit");
    }

    // If productId is provided, attach to product directly
    let createdImage;
    let fileUrl: string | null = null;
    let fileId: string | null = null;

    if (productId) {
      let resolvedVariantId: string | null = null;
      if (rawVariantId) {
        const v = await prisma.productVariant.findFirst({
          where: { id: rawVariantId, productId },
          select: { id: true },
        });
        resolvedVariantId = v?.id ?? null;
      } else if (rawColorName) {
        const v = await prisma.productVariant.findFirst({
          where: { productId, colorName: rawColorName },
          select: { id: true },
        });
        resolvedVariantId = v?.id ?? null;
      }

      createdImage = await prisma.productImage.create({
        data: {
          productId,
          variantId: resolvedVariantId,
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

      fileId = createdImage.id;
      fileUrl = `/api/images/${createdImage.id}`;
    } else {
      // General/Banner upload: Save to public/uploads/banners
      const uploadDir = path.join(process.cwd(), "public/uploads/banners");
      await fs.mkdir(uploadDir, { recursive: true });
      const filename = `banner-${Date.now()}-${Math.random().toString(36).substring(2, 8)}.${format}`;
      const filePath = path.join(uploadDir, filename);
      await fs.writeFile(filePath, buffer);

      fileId = filename;
      fileUrl = `/uploads/banners/${filename}`;
    }

    return apiSuccess(
      {
        id: fileId,
        url: fileUrl,
        secureUrl: fileUrl,
        publicId: fileUrl,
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

