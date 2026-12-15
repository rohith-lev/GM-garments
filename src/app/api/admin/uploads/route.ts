import { randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError } from "@/lib/utils/api";
import { AppError, NotFoundError } from "@/lib/utils/errors";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function matchesImageMagicBytes(buffer: Buffer, format: string): boolean {
  if (format === "jpg") {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (format === "png") {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (format === "webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  return false;
}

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

    const rawMime = file.type?.toLowerCase() || "";
    const ALLOWED_MIME_TYPES: Record<string, { format: string; canonicalMime: string }> = {
      "image/jpeg": { format: "jpg", canonicalMime: "image/jpeg" },
      "image/jpg": { format: "jpg", canonicalMime: "image/jpeg" },
      "image/png": { format: "png", canonicalMime: "image/png" },
      "image/webp": { format: "webp", canonicalMime: "image/webp" },
    };

    const allowed = ALLOWED_MIME_TYPES[rawMime];
    if (!allowed) {
      throw new AppError(400, "INVALID_FILE_TYPE", "Only JPEG, PNG, and WebP images are allowed.");
    }

    if (file.size > MAX_IMAGE_BYTES) {
      throw new AppError(400, "FILE_TOO_LARGE", "Image file exceeds 8MB limit");
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (buffer.length > MAX_IMAGE_BYTES) {
      throw new AppError(400, "FILE_TOO_LARGE", "Image file exceeds 8MB limit");
    }

    if (!matchesImageMagicBytes(buffer, allowed.format)) {
      throw new AppError(
        400,
        "INVALID_IMAGE_CONTENT",
        "Uploaded file contents do not match the declared JPEG, PNG, or WebP format.",
      );
    }

    const format = allowed.format;
    const mimeType = allowed.canonicalMime;
    const safeAltText = altText.slice(0, 200);

    // If productId is provided, attach to product directly
    let createdImage;
    let fileUrl: string | null = null;
    let fileId: string | null = null;

    if (productId) {
      const targetProduct = await prisma.product.findFirst({
        where: { id: productId, isDeleted: false },
        select: { id: true },
      });
      if (!targetProduct) {
        throw new NotFoundError("Product not found.");
      }

      let resolvedVariantId: string | null = null;
      if (rawVariantId) {
        const v = await prisma.productVariant.findFirst({
          where: { id: rawVariantId, productId, isDeleted: false },
          select: { id: true },
        });
        resolvedVariantId = v?.id ?? null;
      } else if (rawColorName) {
        const v = await prisma.productVariant.findFirst({
          where: { productId, colorName: rawColorName, isDeleted: false },
          select: { id: true },
        });
        resolvedVariantId = v?.id ?? null;
      }

      const existingPrimaryCount = await prisma.productImage.count({
        where: { productId, isPrimary: true },
      });

      createdImage = await prisma.productImage.create({
        data: {
          productId,
          variantId: resolvedVariantId,
          publicId: "", // will update with id
          format,
          width: 1000,
          height: 1000,
          altText: safeAltText,
          data: buffer,
          mimeType,
          isPrimary: existingPrimaryCount === 0,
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
      const filename = `banner-${Date.now()}-${randomBytes(8).toString("hex")}.${format}`;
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

