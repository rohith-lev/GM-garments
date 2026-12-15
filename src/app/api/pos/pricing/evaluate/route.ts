import type { NextRequest } from "next/server";
import { z } from "zod";
import { normalizeIndianPhone } from "@/lib/auth/identifier";
import { prisma } from "@/lib/db";
import { requirePosActor } from "@/lib/pos/auth";
import { handlePosOptions, withPosCors } from "@/lib/pos/cors";
import { evaluateServerCartPricing, type DbCartItemInput } from "@/lib/pricing/server-pricing";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const evaluatePosSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1).max(99),
      }),
    )
    .max(100),
  couponCode: z.string().trim().max(40).nullish(),
  customerPhone: z.string().trim().max(20).nullish(),
  extraDiscountPaise: z.coerce.number().int().min(0).max(50_000_000).default(0),
});

export function OPTIONS(request: NextRequest) {
  return handlePosOptions(request);
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requirePosActor(request, "pos.bill");
    await consumeRateLimit({
      key: `pos:pricing:eval:${actor.id}`,
      limit: 180,
      windowSeconds: 60,
    });

    const body = await readJson(request);
    const parsed = evaluatePosSchema.safeParse(body);
    if (!parsed.success) {
      return withPosCors(request, handleApiError(parsed.error));
    }

    if (parsed.data.items.length === 0) {
      return withPosCors(
        request,
        apiSuccess({
          grossSubtotalPaise: 0,
          subtotalPaise: 0,
          productSavingsPaise: 0,
          comboSavingsPaise: 0,
          couponDiscountPaise: 0,
          extraDiscountPaise: 0,
          taxableSubtotalPaise: 0,
          taxPaise: 0,
          cgstPaise: 0,
          sgstPaise: 0,
          totalPaise: 0,
          couponError: null,
        }),
      );
    }

    const qtyByVariant = new Map<string, number>();
    for (const item of parsed.data.items) {
      qtyByVariant.set(item.variantId, (qtyByVariant.get(item.variantId) ?? 0) + item.quantity);
    }

    const variantIds = Array.from(qtyByVariant.keys());
    const dbVariants = await prisma.productVariant.findMany({
      where: {
        id: { in: variantIds },
        isActive: true,
        isDeleted: false,
        product: { status: "PUBLISHED", isDeleted: false },
      },
      include: {
        product: {
          select: {
            id: true,
            categoryId: true,
            brandId: true,
            gstRate: true,
            tags: { select: { tag: { select: { slug: true } } } },
          },
        },
      },
    });

    const variantMap = new Map(dbVariants.map((v) => [v.id, v]));
    const dbItems: DbCartItemInput[] = [];
    for (const [variantId, quantity] of qtyByVariant.entries()) {
      const v = variantMap.get(variantId);
      if (!v) {
        throw new AppError(422, "PRODUCT_UNAVAILABLE", "One or more items are unavailable.");
      }
      dbItems.push({
        id: v.id,
        productId: v.productId,
        variantId: v.id,
        categoryId: v.product.categoryId,
        brandId: v.product.brandId,
        tags: v.product.tags.map((t) => t.tag.slug),
        unitPricePaise: v.pricePaise,
        unitMrpPaise: v.mrpPaise,
        quantity,
      });
    }

    let customerId: string | null = null;
    if (parsed.data.customerPhone && parsed.data.customerPhone.replace(/\D/g, "").length >= 10) {
      try {
        const { identifier } = normalizeIndianPhone(parsed.data.customerPhone);
        const existingCustomer = await prisma.user.findUnique({
          where: { phone: identifier },
          select: { id: true },
        });
        customerId = existingCustomer?.id ?? null;
      } catch {
        customerId = null;
      }
    }

    const { pricing, couponError } = await evaluateServerCartPricing({
      items: dbItems,
      couponCode: parsed.data.couponCode ?? null,
      userId: customerId,
      isAuthenticatedUser: true,
      skipAutoOffers: true,
    });

    const grossSubtotalPaise = dbItems.reduce(
      (acc, item) => acc + item.unitPricePaise * item.quantity,
      0,
    );
    const preManual = Math.max(0, pricing.subtotalPaise - pricing.couponDiscountPaise);
    const extraDiscountPaise = Math.min(preManual, parsed.data.extraDiscountPaise);
    const taxableSubtotalPaise = preManual - extraDiscountPaise;
    const baseLineSubtotalPaise = pricing.lines.reduce((acc, l) => acc + l.lineFinalPaise, 0);
    const taxDiscountRatio =
      baseLineSubtotalPaise > 0 ? taxableSubtotalPaise / baseLineSubtotalPaise : 1;

    const taxPaise = pricing.lines.reduce((acc, line) => {
      const v = variantMap.get(line.item.variantId)!;
      return (
        acc +
        Math.round(line.lineFinalPaise * taxDiscountRatio * (v.product.gstRate / 100))
      );
    }, 0);

    const cgstPaise = Math.floor(taxPaise / 2);
    const sgstPaise = taxPaise - cgstPaise;
    const totalPaise = taxableSubtotalPaise + taxPaise;

    return withPosCors(
      request,
      apiSuccess({
        grossSubtotalPaise,
        subtotalPaise: pricing.subtotalPaise,
        productSavingsPaise: pricing.productSavingsPaise,
        comboSavingsPaise: pricing.comboSavingsPaise,
        couponDiscountPaise: pricing.couponDiscountPaise,
        extraDiscountPaise,
        taxableSubtotalPaise,
        taxPaise,
        cgstPaise,
        sgstPaise,
        totalPaise,
        couponError,
      }),
    );
  } catch (error) {
    return withPosCors(request, handleApiError(error));
  }
}
