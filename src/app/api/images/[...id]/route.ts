import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import fs from "node:fs";
import path from "node:path";

export const runtime = "nodejs";

// In-memory LRU cache for ultra-fast binary image delivery
const memoryCache = new Map<string, { buffer: Buffer; mimeType: string }>();

// Cache placeholder SVG in memory
let placeholderSvgBuffer: Buffer | null = null;
function getPlaceholderSvg(): Buffer {
  if (!placeholderSvgBuffer) {
    try {
      const filePath = path.join(process.cwd(), "public", "placeholder-product.svg");
      if (fs.existsSync(filePath)) {
        placeholderSvgBuffer = fs.readFileSync(filePath);
      }
    } catch {
      // Fallback in-memory SVG
    }
    if (!placeholderSvgBuffer) {
      placeholderSvgBuffer = Buffer.from(
        `<svg width="800" height="800" viewBox="0 0 800 800" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="800" height="800" fill="#FFFFFF"/><rect x="80" y="80" width="640" height="640" rx="8" fill="#F5F5F2" stroke="#E5E5E0" stroke-width="2"/><path d="M310 286L400 250L490 286L530 370L474 398V550H326V398L270 370L310 286Z" stroke="#C9A227" stroke-width="10" stroke-linejoin="round"/><path d="M350 286C350 315 370 330 400 330C430 330 450 315 450 286" stroke="#C9A227" stroke-width="10"/></svg>`,
      );
    }
  }
  return placeholderSvgBuffer;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string | string[] }> },
) {
  try {
    const raw = await params;
    const id = Array.isArray(raw?.id) ? raw.id.join("/") : raw?.id;
    if (!id) {
      return new Response("Missing image id", { status: 400 });
    }

    // Check in-memory cache first
    const cached = memoryCache.get(id);
    if (cached) {
      return new Response(new Uint8Array(cached.buffer), {
        status: 200,
        headers: {
          "Content-Type": cached.mimeType,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }

    // Look up on local disk under public/ (strictly sandboxed to prevent path traversal)
    const publicDir = path.resolve(process.cwd(), "public");
    const normalizedId = path.normalize(id).replace(/^(\.\.[\/\\])+/, "");
    const diskPath = path.resolve(publicDir, normalizedId);

    // Strictly ensure resolved path stays inside public directory and does not traverse out
    if (
      (diskPath === publicDir || diskPath.startsWith(publicDir + path.sep)) &&
      fs.existsSync(diskPath) &&
      fs.statSync(diskPath).isFile()
    ) {
      const buffer = fs.readFileSync(diskPath);
      const ext = path.extname(diskPath).toLowerCase();
      const mimeMap: Record<string, string> = {
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
      };
      const mimeType = mimeMap[ext] || "application/octet-stream";
      return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": mimeType,
          "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
        },
      });
    }

    // Look up in PostgreSQL
    const cleanId = id.replace(/^\/api\/images\//, "");
    const lastPart = cleanId.split("/").pop() || cleanId;
    const prefixedImgId = lastPart.startsWith("img_") ? lastPart : `img_${lastPart}`;

    const image = await prisma.productImage.findFirst({
      where: {
        OR: [
          { id: cleanId },
          { id: prefixedImgId },
          { publicId: cleanId },
          { publicId: `/api/images/${cleanId}` },
          { publicId: `/api/images/${prefixedImgId}` },
          { publicId: { contains: lastPart } },
        ],
      },
      select: {
        id: true,
        data: true,
        mimeType: true,
        format: true,
      },
    });

    if (image?.data) {
      const buffer = Buffer.from(image.data);
      const mimeType = image.mimeType || (image.format === "png" ? "image/png" : "image/webp");

      // Populate memory cache (up to 200 recent images <= 1.5MB each to keep VPS RAM bounded)
      if (buffer.length <= 1.5 * 1024 * 1024) {
        if (memoryCache.size >= 200) {
          const firstKey = memoryCache.keys().next().value;
          if (firstKey) memoryCache.delete(firstKey);
        }
        memoryCache.set(id, { buffer, mimeType });
      }

      return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": mimeType,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }

    // Graceful fallback to branded garment placeholder SVG (status 200 so Next.js Image optimizer succeeds)
    const placeholder = getPlaceholderSvg();
    return new Response(new Uint8Array(placeholder), {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml",
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    });
  } catch (error) {
    console.error("Error serving product image:", error);
    // Even on error, serve the placeholder rather than crashing Next.js Image optimizer
    const placeholder = getPlaceholderSvg();
    return new Response(new Uint8Array(placeholder), {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml",
      },
    });
  }
}

