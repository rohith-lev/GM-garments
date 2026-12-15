import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireAdminActor } from "@/lib/admin/actor";
import { assertSameOrigin } from "@/lib/security/origin";
import { apiSuccess, handleApiError } from "@/lib/utils/api";
import { AppError } from "@/lib/utils/errors";
import { writeAuditLog } from "@/lib/admin/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_CSV_BYTES = 2 * 1024 * 1024; // 2 MB cap before decoding
const MAX_CSV_LINES = 502;

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  return result;
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireAdminActor(request, "imports.manage");

    const declaredLength = Number(request.headers.get("content-length") || "0");
    if (Number.isFinite(declaredLength) && declaredLength > MAX_CSV_BYTES + 64 * 1024) {
      throw new AppError(413, "CSV_TOO_LARGE", "CSV payload exceeds the 2MB maximum size limit.");
    }

    let csvText = "";
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file") as File | null;
      if (!file || typeof file === "string") {
        throw new AppError(400, "MISSING_FILE", "No CSV file provided.");
      }
      if (file.size > MAX_CSV_BYTES) {
        throw new AppError(413, "CSV_TOO_LARGE", "CSV file exceeds the 2MB maximum size limit.");
      }
      csvText = await file.text();
    } else {
      csvText = await request.text();
    }

    if (Buffer.byteLength(csvText, "utf8") > MAX_CSV_BYTES) {
      throw new AppError(413, "CSV_TOO_LARGE", "CSV payload exceeds the 2MB maximum size limit.");
    }

    const lines = csvText.split(/\r?\n/).filter((line) => line.trim().length > 0);
    if (lines.length > MAX_CSV_LINES) {
      throw new AppError(
        422,
        "TOO_MANY_ROWS",
        "Maximum 500 products allowed per CSV import batch to ensure server stability.",
      );
    }
    if (lines.length < 2) {
      throw new AppError(422, "EMPTY_CSV", "CSV file is empty or missing data rows.");
    }

    const headers = parseCsvLine(lines[0]!).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
    const rows = lines.slice(1);

    if (rows.length > 500) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "Maximum 500 products allowed per CSV import batch to ensure server stability.",
        }),
        { status: 422 },
      );
    }

    const nameIdx = headers.findIndex((h) => h.includes("name"));
    const catIdx = headers.findIndex((h) => h.includes("cat"));
    const brandIdx = headers.findIndex((h) => h.includes("brand"));
    const descIdx = headers.findIndex((h) => h.includes("desc"));
    const skuIdx = headers.findIndex((h) => h.includes("sku"));
    const sizeIdx = headers.findIndex((h) => h.includes("size"));
    const colorIdx = headers.findIndex((h) => h.includes("color") && !h.includes("hex"));
    const hexIdx = headers.findIndex((h) => h.includes("hex"));
    const priceIdx = headers.findIndex((h) => h.includes("price"));
    const mrpIdx = headers.findIndex((h) => h.includes("mrp"));
    const stockIdx = headers.findIndex((h) => h.includes("stock"));
    const statusIdx = headers.findIndex((h) => h.includes("status"));

    if (nameIdx === -1 || catIdx === -1 || skuIdx === -1 || priceIdx === -1) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: "Missing required CSV columns: Name, CategorySlug, SKU, and PriceRupees are required.",
        }),
        { status: 422 },
      );
    }

    // Cache categories and brands (match by slug or ID)
    const categories = await prisma.category.findMany({ select: { id: true, slug: true } });
    const categoryMap = new Map<string, string>();
    categories.forEach((c) => {
      categoryMap.set(c.slug.toLowerCase(), c.id);
      categoryMap.set(c.id.toLowerCase(), c.id);
    });

    const brands = await prisma.brand.findMany({ select: { id: true, name: true } });
    const brandMap = new Map(brands.map((b) => [b.name.toLowerCase(), b.id]));

    const errors: Array<{ row: number; error: string }> = [];
    let importedCount = 0;

    for (let i = 0; i < rows.length; i++) {
      const rowNum = i + 2; // 1-indexed, header is row 1
      const values = parseCsvLine(rows[i]!);

      const name = values[nameIdx];
      const catSlug = values[catIdx]?.toLowerCase();
      const sku = values[skuIdx]?.toUpperCase();
      const priceStr = values[priceIdx];
      const mrpStr = mrpIdx !== -1 ? values[mrpIdx] : priceStr;
      const stockStr = stockIdx !== -1 ? values[stockIdx] : "10";
      const brandName = brandIdx !== -1 ? values[brandIdx] : null;
      const description = descIdx !== -1 ? values[descIdx] : null;
      const size = sizeIdx !== -1 ? values[sizeIdx] : "Standard";
      const color = colorIdx !== -1 ? values[colorIdx] : null;
      const colorHex = hexIdx !== -1 && values[hexIdx]?.startsWith("#") ? values[hexIdx] : null;
      const status = statusIdx !== -1 && values[statusIdx]?.toUpperCase() === "PUBLISHED" ? "PUBLISHED" : "DRAFT";

      if (!name || name.length < 2) {
        errors.push({ row: rowNum, error: "Product name must be at least 2 characters." });
        continue;
      }

      if (!catSlug || !categoryMap.has(catSlug)) {
        errors.push({ row: rowNum, error: `Invalid CategorySlug: "${catSlug || ""}".` });
        continue;
      }

      if (!sku || sku.length < 3) {
        errors.push({ row: rowNum, error: `Invalid SKU: "${sku || ""}".` });
        continue;
      }

      const price = parseFloat(priceStr || "0");
      const mrp = parseFloat(mrpStr || "0");
      if (isNaN(price) || price <= 0) {
        errors.push({ row: rowNum, error: "Price must be a valid positive number." });
        continue;
      }

      const pricePaise = Math.round(price * 100);
      const mrpPaise = Math.max(pricePaise, Math.round((mrp > 0 ? mrp : price) * 100));
      const stock = Math.max(0, parseInt(stockStr || "0", 10) || 0);

      // Resolve category & brand
      const categoryId = categoryMap.get(catSlug)!;
      let brandId: string | null = null;
      if (brandName) {
        const existingBrand = brandMap.get(brandName.toLowerCase());
        if (existingBrand) {
          brandId = existingBrand;
        } else {
          const brandSlug = brandName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
          const createdBrand = await prisma.brand.create({
            data: { name: brandName, slug: brandSlug },
          });
          brandId = createdBrand.id;
          brandMap.set(brandName.toLowerCase(), brandId);
        }
      }

      try {
        const slug = name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "") +
          "-" +
          Date.now().toString(36) +
          "-" +
          Math.floor(Math.random() * 1000);

        await prisma.$transaction(async (tx) => {
          const product = await tx.product.create({
            data: {
              name,
              slug,
              categoryId,
              brandId,
              description,
              status,
              minPricePaise: pricePaise,
              maxPricePaise: pricePaise,
              maxMrpPaise: mrpPaise,
              inStock: stock > 0,
              totalStock: stock,
            },
          });

          const variant = await tx.productVariant.create({
            data: {
              productId: product.id,
              sku,
              size,
              colorName: color,
              colorHex,
              pricePaise,
              mrpPaise,
            },
          });

          await tx.inventory.create({
            data: {
              variantId: variant.id,
              onHand: stock,
            },
          });

          // Create placeholder image
          await tx.productImage.create({
            data: {
              productId: product.id,
              publicId: "/placeholder-product.svg",
              altText: name,
              width: 800,
              height: 800,
              isPrimary: true,
            },
          });
        });

        importedCount++;
      } catch (err: unknown) {
        const message =
          err instanceof AppError
            ? err.message
            : err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002"
              ? "Duplicate product SKU or slug"
              : "Failed to import row due to validation or constraint error";
        errors.push({ row: rowNum, error: message });
      }
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "product.bulk_import",
      entityType: "Product",
      after: { importedCount, errorCount: errors.length } as any,
      ipHash: actor.ipHash,
      userAgent: actor.userAgent,
    });

    return apiSuccess({
      importedCount,
      totalRows: rows.length,
      errors,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
