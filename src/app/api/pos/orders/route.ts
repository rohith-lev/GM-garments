import type { NextRequest } from "next/server";
import { PaymentProvider, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { writeAuditLog } from "@/lib/admin/audit";
import { normalizeIndianPhone } from "@/lib/auth/identifier";
import { hasPermission } from "@/lib/auth/permissions";
import { recalculateProductMetrics, recalculateProductSold } from "@/lib/catalog/aggregates";
import { imageUrl } from "@/lib/catalog/media";
import { STORE_POLICY_INFO } from "@/lib/config/policies";
import { requirePosActor, verifyManagerOverridePin } from "@/lib/pos/auth";
import { handlePosOptions, withPosCors } from "@/lib/pos/cors";
import { evaluateServerCartPricing, type DbCartItemInput } from "@/lib/pricing/server-pricing";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { requestMeta } from "@/lib/security/request-meta";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError, ForbiddenError, NotFoundError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let posSeqEnsured = false;

const createPosOrderSchema = z.object({
  items: z
    .array(
      z.object({
        variantId: z.string().trim().min(1),
        quantity: z.coerce.number().int().min(1).max(99),
      }),
    )
    .min(1, "Bill must contain at least one item.")
    .max(100, "Maximum 100 line items per POS bill."),
  customerPhone: z.string().trim().min(10).max(20).optional(),
  customerName: z.string().trim().min(1).max(120).optional(),
  sectionId: z.string().trim().min(1).optional(),
  terminalId: z.string().trim().min(1).optional(),
  couponCode: z.string().trim().max(40).optional(),
  extraDiscountPaise: z.coerce.number().int().min(0).max(50_000_000).default(0),
  managerPin: z.string().trim().min(4).max(12).optional(),
  payments: z
    .array(
      z.object({
        method: z.enum(["CASH", "UPI", "CARD"]),
        amountPaise: z.coerce.number().int().min(1),
        reference: z.string().trim().max(100).optional(),
      }),
    )
    .min(1, "At least one payment tender is required.")
    .max(4, "Maximum 4 split payment entries allowed."),
  note: z.string().trim().max(300).optional(),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

function serializePosOrder(order: {
  id: string;
  number: string;
  channel: string;
  status: string;
  mrpTotalPaise: number;
  subtotalPaise: number;
  itemDiscountPaise: number;
  couponDiscountPaise: number;
  taxPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
  couponCode: string | null;
  phone: string;
  createdAt: Date;
  paidAt: Date | null;
  billedBy: { id: string; name: string | null } | null;
  section: { id: string; name: string; code: string } | null;
  terminal: { id: string; name: string; code: string } | null;
  user: { id: string; name: string | null; phone: string | null };
  items: Array<{
    id: string;
    productName: string;
    brandName: string | null;
    variantLabel: string;
    sku: string;
    hsnCode: string | null;
    quantity: number;
    unitPricePaise: number;
    unitMrpPaise: number;
    lineDiscountPaise: number;
    taxRate: number;
    taxPaise: number;
    totalPaise: number;
  }>;
  payments: Array<{
    id: string;
    provider: PaymentProvider;
    amountPaise: number;
    status: string;
    method: string | null;
    providerPaymentId: string | null;
  }>;
}) {
  return {
    id: order.id,
    number: order.number,
    channel: order.channel,
    status: order.status,
    mrpTotalPaise: order.mrpTotalPaise,
    subtotalPaise: order.subtotalPaise,
    itemDiscountPaise: order.itemDiscountPaise,
    couponDiscountPaise: order.couponDiscountPaise,
    taxPaise: order.taxPaise,
    cgstPaise: order.cgstPaise,
    sgstPaise: order.sgstPaise,
    igstPaise: order.igstPaise,
    totalPaise: order.totalPaise,
    couponCode: order.couponCode,
    phone: order.phone,
    createdAt: order.createdAt.toISOString(),
    paidAt: order.paidAt?.toISOString() ?? null,
    billedBy: order.billedBy,
    section: order.section,
    terminal: order.terminal,
    customer: {
      id: order.user.id,
      name: order.user.name || "Walk-in Customer",
      phone: order.user.phone || order.phone,
    },
    items: order.items,
    payments: order.payments,
  };
}

export function OPTIONS(request: NextRequest) {
  return handlePosOptions(request);
}

export async function GET(request: NextRequest) {
  try {
    const actor = await requirePosActor(request, "pos.bill");
    await consumeRateLimit({
      key: `pos:orders:list:${actor.id}`,
      limit: 120,
      windowSeconds: 60,
    });

    const { searchParams } = request.nextUrl;
    const q = searchParams.get("q")?.trim() || "";
    const rawLimit = Number.parseInt(searchParams.get("limit") || "25", 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, rawLimit)) : 25;

    const orders = await prisma.order.findMany({
      where: {
        channel: "POS",
        ...(q
          ? {
              OR: [
                { number: { contains: q, mode: "insensitive" } },
                { phone: { contains: q } },
                { user: { name: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        billedBy: { select: { id: true, name: true } },
        section: { select: { id: true, name: true, code: true } },
        terminal: { select: { id: true, name: true, code: true } },
        user: { select: { id: true, name: true, phone: true } },
        items: true,
        payments: true,
      },
    });

    return withPosCors(
      request,
      apiSuccess({
        orders: orders.map(serializePosOrder),
        store: {
          legalName: STORE_POLICY_INFO.legalName,
          tradeName: STORE_POLICY_INFO.tradeName,
          address: STORE_POLICY_INFO.address,
          phone: STORE_POLICY_INFO.phone,
        },
      }),
    );
  } catch (error) {
    return withPosCors(request, handleApiError(error));
  }
}

export async function POST(request: NextRequest) {
  try {
    const actor = await requirePosActor(request, "pos.bill");
    const meta = requestMeta(request);
    await consumeRateLimit({
      key: `pos:orders:create:${actor.id}`,
      limit: 60,
      windowSeconds: 60,
    });

    const body = await readJson(request);
    const parsed = createPosOrderSchema.safeParse(body);
    if (!parsed.success) {
      return withPosCors(request, handleApiError(parsed.error));
    }

    const headerKey = request.headers.get("x-idempotency-key")?.trim();
    const idempotencyKey = parsed.data.idempotencyKey || headerKey;
    if (!idempotencyKey || idempotencyKey.length < 8) {
      throw new AppError(
        400,
        "IDEMPOTENCY_KEY_REQUIRED",
        "A unique idempotencyKey (min 8 chars) is required for POS billing.",
      );
    }

    // 1. Idempotency check
    const existingOrder = await prisma.order.findUnique({
      where: { idempotencyKey },
      include: {
        billedBy: { select: { id: true, name: true } },
        section: { select: { id: true, name: true, code: true } },
        terminal: { select: { id: true, name: true, code: true } },
        user: { select: { id: true, name: true, phone: true } },
        items: true,
        payments: true,
      },
    });

    if (existingOrder) {
      if (existingOrder.channel !== "POS") {
        throw new AppError(409, "IDEMPOTENCY_CONFLICT", "Idempotency key belongs to a web order.");
      }
      return withPosCors(
        request,
        apiSuccess({
          order: serializePosOrder(existingOrder),
          store: {
            legalName: STORE_POLICY_INFO.legalName,
            tradeName: STORE_POLICY_INFO.tradeName,
            address: STORE_POLICY_INFO.address,
            phone: STORE_POLICY_INFO.phone,
          },
          replayed: true,
        }),
      );
    }

    const {
      items: rawItems,
      customerPhone,
      customerName,
      couponCode,
      extraDiscountPaise,
      managerPin,
      payments,
      note,
    } = parsed.data;

    // 2. Discount override permission check
    let overrideApprovedBy: { id: string; name: string | null } | null = null;
    if (extraDiscountPaise > 0 && !hasPermission(actor.role, "pos.discount.override")) {
      if (!managerPin) {
        throw new ForbiddenError("Manager PIN override is required for ad-hoc POS discounts.");
      }
      await consumeRateLimit({
        key: `pos:override-pin:actor:${actor.id}`,
        limit: 5,
        windowSeconds: 900,
      });
      await consumeRateLimit({
        key: `pos:override-pin:ip:${meta.rateLimitKey}`,
        limit: 10,
        windowSeconds: 900,
      });
      overrideApprovedBy = await verifyManagerOverridePin(managerPin);
      if (!overrideApprovedBy) {
        throw new ForbiddenError("Invalid Manager override PIN.");
      }
    }

    // 3. Validate section & terminal if supplied
    const resolvedSectionId = parsed.data.sectionId || actor.sectionId || null;
    const resolvedTerminalId = parsed.data.terminalId || actor.terminalId || null;

    let invoicePrefix = "POS";
    if (resolvedTerminalId) {
      const term = await prisma.storeTerminal.findFirst({
        where: { id: resolvedTerminalId, isActive: true },
        select: { id: true, invoicePrefix: true },
      });
      if (!term) throw new NotFoundError("Selected POS terminal not found or inactive.");
      invoicePrefix = term.invoicePrefix || "POS";
    }
    if (resolvedSectionId) {
      const sec = await prisma.storeSection.findFirst({
        where: { id: resolvedSectionId, isActive: true },
        select: { id: true },
      });
      if (!sec) throw new NotFoundError("Selected store section not found or inactive.");
    }

    // 4. Resolve or quick-create unified CRM customer
    let customer: { id: string; name: string | null; phone: string | null; email: string | null };
    if (customerPhone) {
      const { identifier: normalizedPhone } = normalizeIndianPhone(customerPhone);
      const existingCustomer = await prisma.user.findUnique({
        where: { phone: normalizedPhone },
        select: { id: true, name: true, phone: true, email: true, role: true, isActive: true },
      });
      if (existingCustomer) {
        if (!existingCustomer.isActive || existingCustomer.role !== "CUSTOMER") {
          throw new AppError(403, "CUSTOMER_INELIGIBLE", "Customer account cannot be billed.");
        }
        customer =
          customerName && !existingCustomer.name
            ? await prisma.user.update({
                where: { id: existingCustomer.id },
                data: { name: customerName },
                select: { id: true, name: true, phone: true, email: true },
              })
            : existingCustomer;
      } else {
        customer = await prisma.user.create({
          data: {
            phone: normalizedPhone,
            name: customerName || "Store Customer",
            role: "CUSTOMER",
            isActive: true,
          },
          select: { id: true, name: true, phone: true, email: true },
        });
      }
    } else {
      const walkin = await prisma.user.upsert({
        where: { email: "walkin@gmgarments.local" },
        update: {},
        create: {
          email: "walkin@gmgarments.local",
          name: "Walk-in Customer",
          role: "CUSTOMER",
          isActive: true,
        },
        select: { id: true, name: true, phone: true, email: true },
      });
      customer = walkin;
    }

    // 5. Merge duplicate variantId lines and load authoritative DB products/variants
    const qtyByVariant = new Map<string, number>();
    for (const item of rawItems) {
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
          include: {
            brand: { select: { name: true } },
            tags: { select: { tag: { select: { slug: true } } } },
            images: {
              select: { publicId: true },
              orderBy: [{ isPrimary: "desc" }, { position: "asc" }],
              take: 1,
            },
          },
        },
      },
    });

    const variantMap = new Map(dbVariants.map((v) => [v.id, v]));
    const dbCartItems: DbCartItemInput[] = [];
    for (const [variantId, quantity] of qtyByVariant.entries()) {
      const v = variantMap.get(variantId);
      if (!v) {
        throw new AppError(422, "PRODUCT_UNAVAILABLE", "One or more scanned items are unavailable.");
      }
      dbCartItems.push({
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

    const { pricing } = await evaluateServerCartPricing({
      items: dbCartItems,
      couponCode: couponCode || null,
      userId: customer.id,
      isAuthenticatedUser: true,
      strictCoupon: true,
      skipAutoOffers: true,
    });

    const preManualDiscountSubtotal = Math.max(
      0,
      pricing.subtotalPaise - pricing.couponDiscountPaise,
    );
    if (extraDiscountPaise > preManualDiscountSubtotal) {
      throw new AppError(
        422,
        "INVALID_DISCOUNT",
        "Ad-hoc POS discount cannot exceed the bill subtotal.",
      );
    }

    const taxableSubtotalPaise = preManualDiscountSubtotal - extraDiscountPaise;
    const baseLineSubtotalPaise = pricing.lines.reduce((acc, l) => acc + l.lineFinalPaise, 0);
    const comboRatio =
      baseLineSubtotalPaise > 0 ? pricing.subtotalPaise / baseLineSubtotalPaise : 1;
    const taxDiscountRatio =
      baseLineSubtotalPaise > 0 ? taxableSubtotalPaise / baseLineSubtotalPaise : 1;

    const itemsWithTax = pricing.lines.map((line) => {
      const v = variantMap.get(line.item.variantId)!;
      const p = v.product;
      const itemTaxPaise = Math.round(
        line.lineFinalPaise * taxDiscountRatio * (p.gstRate / 100),
      );
      const adjustedLineTotalPaise = Math.round(line.lineFinalPaise * comboRatio);
      return {
        productId: p.id,
        variantId: v.id,
        productName: p.name,
        brandName: p.brand?.name || null,
        variantLabel: [v.colorName, v.size].filter(Boolean).join(" / ") || "Standard",
        sku: v.sku,
        unitPricePaise: v.pricePaise,
        unitMrpPaise: v.mrpPaise,
        lineDiscountPaise: Math.max(0, line.lineMrpPaise - adjustedLineTotalPaise),
        gstRate: p.gstRate,
        hsnCode: p.hsnCode || "61091000",
        itemTaxPaise,
        quantity: line.item.quantity,
        lineFinalPaise: adjustedLineTotalPaise,
        imageUrl: imageUrl(p.images[0]?.publicId, 400),
      };
    });

    const orderTaxPaise = itemsWithTax.reduce((acc, item) => acc + item.itemTaxPaise, 0);
    const cgstPaise = Math.floor(orderTaxPaise / 2);
    const sgstPaise = orderTaxPaise - cgstPaise;
    const igstPaise = 0; // Intra-state counter sale
    const totalPaise = taxableSubtotalPaise + orderTaxPaise;

    if (totalPaise < 100) {
      throw new AppError(422, "MIN_ORDER_AMOUNT", "Minimum payable bill amount is ₹1.");
    }

    const paidTotalPaise = payments.reduce((acc, p) => acc + p.amountPaise, 0);
    if (paidTotalPaise !== totalPaise) {
      throw new AppError(
        422,
        "PAYMENT_TOTAL_MISMATCH",
        `Payment tender total (₹${(paidTotalPaise / 100).toFixed(2)}) must match bill total (₹${(totalPaise / 100).toFixed(2)}).`,
      );
    }

    if (!posSeqEnsured) {
      await prisma.$executeRaw`CREATE SEQUENCE IF NOT EXISTS pos_invoice_seq START WITH 1000`;
      posSeqEnsured = true;
    }
    const seqRows = await prisma.$queryRaw<Array<{ seq: bigint }>>`SELECT nextval('pos_invoice_seq') AS seq`;
    const seqNum = Number(seqRows[0]?.seq ?? Date.now() % 1_000_000);
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const safePrefix = invoicePrefix.replace(/[^A-Z0-9-]/gi, "").toUpperCase() || "POS";
    const orderNumber = `${safePrefix}-${dateStr}-${String(seqNum).padStart(6, "0")}`;

    const validatedCouponCode = pricing.appliedCoupon?.code ?? null;
    const phoneForOrder = customer.phone || "+910000000000";
    const emailForOrder = customer.email || `pos-${customer.id}@gmgarments.local`;
    const now = new Date();

    let createdOrder;
    try {
      createdOrder = await prisma.$transaction(async (tx) => {
        if (validatedCouponCode) {
          const coupon = await tx.coupon.findUnique({ where: { code: validatedCouponCode } });
          if (coupon) {
            if (coupon.maxUses !== null) {
              const updatedCoupon = await tx.coupon.updateMany({
                where: { id: coupon.id, usedCount: { lt: coupon.maxUses } },
                data: { usedCount: { increment: 1 } },
              });
              if (updatedCoupon.count === 0) {
                throw new AppError(409, "COUPON_EXHAUSTED", `Coupon ${validatedCouponCode} usage limit reached.`);
              }
            } else {
              await tx.coupon.update({
                where: { id: coupon.id },
                data: { usedCount: { increment: 1 } },
              });
            }

            if (coupon.maxUsesPerUser !== null) {
              await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${customer.id} FOR UPDATE`;
              const usedByCustomer = await tx.order.count({
                where: {
                  userId: customer.id,
                  couponCode: validatedCouponCode,
                  status: { notIn: ["PENDING_PAYMENT", "PAYMENT_FAILED", "EXPIRED", "CANCELLED"] },
                },
              });
              if (usedByCustomer >= coupon.maxUsesPerUser) {
                throw new AppError(409, "COUPON_USER_LIMIT", `Customer has already reached usage limit for ${validatedCouponCode}.`);
              }
            }
          }
        }

        // Lock and deduct available stock (onHand - reserved >= qty)
        const affectedProductIds = new Set<string>();
        for (const [variantId, qty] of qtyByVariant.entries()) {
          const v = variantMap.get(variantId)!;
          affectedProductIds.add(v.productId);

          const locked = await tx.$queryRaw<Array<{ onHand: number; reserved: number }>>`
            SELECT "onHand", "reserved"
            FROM "Inventory"
            WHERE "variantId" = ${variantId}
            FOR UPDATE
          `;
          const onHand = locked[0]?.onHand ?? 0;
          const reserved = locked[0]?.reserved ?? 0;
          const available = onHand - reserved;
          if (available < qty) {
            throw new AppError(
              409,
              "OUT_OF_STOCK",
              `Insufficient available stock for ${v.product.name} (${v.sku}). Available: ${Math.max(0, available)}.`,
            );
          }

          await tx.inventory.update({
            where: { variantId },
            data: { onHand: { decrement: qty } },
          });
        }

        const order = await tx.order.create({
          data: {
            number: orderNumber,
            userId: customer.id,
            channel: "POS",
            sectionId: resolvedSectionId,
            terminalId: resolvedTerminalId,
            billedById: actor.id,
            status: "PAID",
            paidAt: now,
            currency: "INR",
            mrpTotalPaise: pricing.mrpTotalPaise,
            subtotalPaise: pricing.subtotalPaise,
            itemDiscountPaise:
              pricing.productSavingsPaise + pricing.comboSavingsPaise + extraDiscountPaise,
            couponDiscountPaise: pricing.couponDiscountPaise,
            shippingPaise: 0,
            taxPaise: orderTaxPaise,
            cgstPaise,
            sgstPaise,
            igstPaise,
            totalPaise,
            couponCode: validatedCouponCode,
            email: emailForOrder,
            phone: phoneForOrder,
            shippingAddress: {
              mode: "IN_STORE_PICKUP",
              name: customer.name || customerName || "Walk-in Customer",
              phone: phoneForOrder,
              city: "Tirupur",
              state: "Tamil Nadu",
              pincode: "641601",
            } as Prisma.InputJsonValue,
            billingAddress: {
              mode: "IN_STORE_PICKUP",
              name: customer.name || customerName || "Walk-in Customer",
              phone: phoneForOrder,
              city: "Tirupur",
              state: "Tamil Nadu",
              pincode: "641601",
            } as Prisma.InputJsonValue,
            customerNote: note || null,
            internalNote: overrideApprovedBy
              ? `POS discount ₹${(extraDiscountPaise / 100).toFixed(2)} approved by ${overrideApprovedBy.name || overrideApprovedBy.id}`
              : null,
            idempotencyKey,
            items: {
              create: itemsWithTax.map((item) => ({
                productId: item.productId,
                variantId: item.variantId,
                productName: item.productName,
                brandName: item.brandName,
                variantLabel: item.variantLabel,
                sku: item.sku,
                unitPricePaise: item.unitPricePaise,
                unitMrpPaise: item.unitMrpPaise,
                lineDiscountPaise: item.lineDiscountPaise,
                taxRate: item.gstRate,
                taxPaise: item.itemTaxPaise,
                quantity: item.quantity,
                totalPaise: item.lineFinalPaise,
                imageUrl: item.imageUrl,
                hsnCode: item.hsnCode,
              })),
            },
            payments: {
              create: payments.map((p, idx) => ({
                provider: p.method as PaymentProvider,
                providerOrderId: `pos_${orderNumber}_${idx + 1}`,
                providerPaymentId: p.reference ? `posref_${orderNumber}_${idx + 1}_${p.reference}` : null,
                amountPaise: p.amountPaise,
                currency: "INR",
                status: "CAPTURED",
                method: p.method,
                signatureVerified: true,
                capturedAt: now,
              })),
            },
            statusHistory: {
              create: {
                fromStatus: null,
                toStatus: "PAID",
                changedById: actor.id,
                note: `In-store POS bill by ${actor.name || actor.email || actor.id}`,
              },
            },
          },
          include: {
            billedBy: { select: { id: true, name: true } },
            section: { select: { id: true, name: true, code: true } },
            terminal: { select: { id: true, name: true, code: true } },
            user: { select: { id: true, name: true, phone: true } },
            items: true,
            payments: true,
          },
        });

        for (const [variantId, qty] of qtyByVariant.entries()) {
          await tx.stockMovement.create({
            data: {
              variantId,
              type: "POS_SALE",
              quantity: -qty,
              referenceType: "ORDER",
              referenceId: order.id,
              note: `POS invoice ${order.number}`,
              actorId: actor.id,
            },
          });
        }

        for (const productId of affectedProductIds) {
          await recalculateProductMetrics(productId, tx);
          await recalculateProductSold(productId, tx);
        }

        return order;
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        throw new AppError(409, "CONCURRENT_ORDER", "POS bill is already being processed.");
      }
      throw err;
    }

    await writeAuditLog({
      actorId: actor.id,
      action: "pos.order.created",
      entityType: "Order",
      entityId: createdOrder.id,
      after: {
        number: createdOrder.number,
        totalPaise: createdOrder.totalPaise,
        sectionId: resolvedSectionId,
        terminalId: resolvedTerminalId,
      } as Prisma.InputJsonValue,
      ipHash: meta.ipHash,
      userAgent: meta.userAgent,
    });

    return withPosCors(
      request,
      apiSuccess(
        {
          order: serializePosOrder(createdOrder),
          store: {
            legalName: STORE_POLICY_INFO.legalName,
            tradeName: STORE_POLICY_INFO.tradeName,
            address: STORE_POLICY_INFO.address,
            phone: STORE_POLICY_INFO.phone,
          },
          replayed: false,
        },
        201,
      ),
    );
  } catch (error) {
    return withPosCors(request, handleApiError(error));
  }
}
