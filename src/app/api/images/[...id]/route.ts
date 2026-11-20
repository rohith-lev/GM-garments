import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";

// In-memory LRU cache for ultra-fast binary image delivery
const memoryCache = new Map<string, { buffer: Buffer; mimeType: string }>();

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

    // Look up in PostgreSQL
    const image = await prisma.productImage.findFirst({
      where: {
        OR: [
          { id },
          { publicId: id },
          { publicId: `/api/images/${id}` },
          { publicId: id.replace(/^\/api\/images\//, "") },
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

      // Populate memory cache (up to 200 recent images)
      if (memoryCache.size > 200) {
        const firstKey = memoryCache.keys().next().value;
        if (firstKey) memoryCache.delete(firstKey);
      }
      memoryCache.set(id, { buffer, mimeType });

      return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": mimeType,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }

    // Fallback if no binary data found
    return new Response("Image not found", { status: 404 });
  } catch (error) {
    console.error("Error serving product image from database:", error);
    return new Response("Internal Server Error", { status: 500 });
  }
}

