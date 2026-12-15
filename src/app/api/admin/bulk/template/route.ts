import { NextRequest, NextResponse } from "next/server";
import { requireAdminActor } from "@/lib/admin/actor";
import { handleApiError } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    await requireAdminActor(request, "imports.manage");
  } catch (error) {
    return handleApiError(error);
  }
  const headers = [
    "Name",
    "CategorySlug",
    "BrandName",
    "Description",
    "SKU",
    "Size",
    "Color",
    "ColorHex",
    "PriceRupees",
    "MRPRupees",
    "Stock",
    "Status",
  ];

  const sampleRows = [
    [
      "Essential Oxford Slim Fit Shirt",
      "men-shirts",
      "GM Signature",
      "Crisp breathable 100% combed cotton shirt.",
      "GM-SHIRT-WHT-M",
      "M",
      "Pure White",
      "#FFFFFF",
      "1299",
      "1999",
      "25",
      "PUBLISHED",
    ],
    [
      "Essential Oxford Slim Fit Shirt",
      "men-shirts",
      "GM Signature",
      "Crisp breathable 100% combed cotton shirt.",
      "GM-SHIRT-WHT-L",
      "L",
      "Pure White",
      "#FFFFFF",
      "1299",
      "1999",
      "30",
      "PUBLISHED",
    ],
    [
      "ZenFlex Dual-Layer Eco Mat",
      "yoga-mats-props",
      "ZenFlex",
      "High density anti-tear TPE yoga mat with alignment guide.",
      "ZF-MAT-BLU-6MM",
      "6mm",
      "Ocean Blue",
      "#1B2A4A",
      "1499",
      "2499",
      "50",
      "PUBLISHED",
    ],
  ];

  const csvContent = [
    headers.join(","),
    ...sampleRows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")),
  ].join("\n");

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="gm_products_import_template.csv"',
    },
  });
}

