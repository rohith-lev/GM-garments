import type { NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { imageUrl } from "@/lib/catalog/media";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { normalizeIndianPhone } from "@/lib/auth/identifier";
import { getCustomerSession } from "@/lib/auth/session";
import { createOrderAccessToken } from "@/lib/payment/razorpay";
import { evaluateServerCartPricing, type DbCartItemInput } from "@/lib/pricing/server-pricing";
import { assertSameOrigin } from "@/lib/security/origin";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { requestMeta } from "@/lib/security/request-meta";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RESERVATION_MINUTES = 15;
let orderSeqEnsured = false;

const createOrderSchema = z.object({
  items: z.array(
    z.object({
      id: z.string().trim().min(1), // variantId
      productId: z.string().trim().min(1),
      name: z.string().trim().min(1),
      brandName: z.string().nullish(),
      sku: z.string().trim().min(1),
      size: z.string().nullish(),
      colorName: z.string().nullish(),
      pricePaise: z.coerce.number().int().min(1),
      mrpPaise: z.coerce.number().int().min(1),
      imageUrl: z.string().default("/placeholder-product.svg"),
      quantity: z.coerce.number().int().min(1).max(99),
    }),
  ).min(1, "Order must contain at least one item").max(50, "Maximum 50 line items per order"),
  shippingAddress: z.object({
    name: z.string().trim().min(2, "Full name required"),
    phone: z.string().trim().min(10, "Valid phone number required"),
    street: z.string().trim().min(3, "Address required"),
    city: z.string().trim().min(2, "City required"),
    state: z.string().trim().min(2, "State required"),
    pincode: z.string().trim().length(6, "6-digit PIN code required"),
  }),
  email: z.string().trim().email("Enter a valid email address").optional(),
  paymentMethod: z.enum(["RAZORPAY", "UPI", "CARD", "NETBANKING"]).default("RAZORPAY"),
  couponCode: z.string().nullish(),
  customerNote: z.string().nullish(),
  idempotencyKey: z.string().trim().min(8).max(128).optional(),
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const meta = requestMeta(request);
    await consumeRateLimit({
      key: `order:create:${meta.rateLimitKey}`,
      limit: 25,
      windowSeconds: 10 * 60,
    });

    const body = await readJson(request);
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    const {
      items,
      shippingAddress,
      email: checkoutEmail,
      paymentMethod,
      couponCode,
      customerNote,
      idempotencyKey,
    } = parsed.data;
    const normalizedCheckoutEmail = checkoutEmail?.trim().toLowerCase() || null;

    let normalizedPhone: string;
    try {
      normalizedPhone = normalizeIndianPhone(shippingAddress.phone).identifier;
    } catch {
      throw new AppError(422, "INVALID_PHONE", "Enter a valid 10-digit Indian mobile number.");
    }

    const session = await getCustomerSession();

    if (idempotencyKey) {
      const existingOrder = await prisma.order.findUnique({
        where: { idempotencyKey },
        select: {
          id: true,
          number: true,
          userId: true,
          phone: true,
          totalPaise: true,
          status: true,
          reservedUntil: true,
          user: { select: { phoneVerifiedAt: true } },
        },
      });
      if (existingOrder) {
        const isSameCaller = session?.user
          ? existingOrder.userId === session.user.id
          : existingOrder.user.phoneVerifiedAt === null && existingOrder.phone === normalizedPhone;
        if (!isSameCaller) {
          throw new AppError(409, "IDEMPOTENCY_CONFLICT", "Idempotency key belongs to another order.");
        }
        const isExpired =
          existingOrder.reservedUntil !== null && existingOrder.reservedUntil <= new Date();
        if (existingOrder.status !== "PENDING_PAYMENT" || isExpired) {
          throw new AppError(
            409,
            "ORDER_RETRY_REQUIRED",
            "Previous checkout attempt expired or failed. Please try placing the order again.",
          );
        }
        return apiSuccess({
          orderId: existingOrder.id,
          orderNumber: existingOrder.number,
          orderAccessToken: createOrderAccessToken(existingOrder.id, existingOrder.number),
          totalPaise: existingOrder.totalPaise,
          status: existingOrder.status,
        });
      }
    }

    // Check pincode serviceability
    const serviceablePin = await prisma.deliveryPincode.findFirst({
      where: { pinCode: shippingAddress.pincode, isActive: true },
    });
    const isValidIndianPinFormat = /^[1-8][0-9]{5}$/.test(shippingAddress.pincode);
    if (!serviceablePin && !isValidIndianPinFormat) {
      throw new AppError(
        422,
        "UNSERVICEABLE_PINCODE",
        `Delivery is not currently available to PIN code ${shippingAddress.pincode}.`,
      );
    }

    // Identify customer securely
    let userId: string;
    let customerEmail: string;
    let customerPhone: string;
    let shouldSaveAddress = false;

    if (session?.user) {
      userId = session.user.id;
      customerEmail = normalizedCheckoutEmail || session.user.email || `${normalizedPhone}@gmgarments.local`;
      customerPhone = session.user.phone || normalizedPhone;
      shouldSaveAddress = true;

      if (normalizedCheckoutEmail && !session.user.email) {
        const emailTaken = await prisma.user.findUnique({
          where: { email: normalizedCheckoutEmail },
          select: { id: true },
        });
        if (!emailTaken) {
          await prisma.user.update({
            where: { id: session.user.id },
            data: {
              email: normalizedCheckoutEmail,
              ...(!session.user.name && shippingAddress.name ? { name: shippingAddress.name } : {}),
            },
          });
        }
      }
    } else {
      // Guest checkout: never verify phone without OTP and never mutate existing users
      let user = await prisma.user.findFirst({
        where: { phone: normalizedPhone },
      });

      if (!user) {
        const canAssignEmail = normalizedCheckoutEmail
          ? !(await prisma.user.findUnique({ where: { email: normalizedCheckoutEmail }, select: { id: true } }))
          : false;

        user = await prisma.user.create({
          data: {
            phone: normalizedPhone,
            name: shippingAddress.name,
            ...(canAssignEmail ? { email: normalizedCheckoutEmail } : {}),
            role: "CUSTOMER",
            phoneVerifiedAt: null,
          },
        });
        shouldSaveAddress = true;
      } else {
        if (!user.isActive) {
          throw new AppError(403, "ACCOUNT_DISABLED", "This account is currently disabled.");
        }
        if (user.role !== "CUSTOMER") {
          throw new AppError(422, "INVALID_ACCOUNT", "Please sign in or use a customer mobile number.");
        }
      }

      userId = user.id;
      customerEmail = normalizedCheckoutEmail || user.email || `${normalizedPhone}@gmgarments.local`;
      customerPhone = normalizedPhone;
    }

    // Validate existing product and variant IDs from database
    const inputProductIds = [...new Set(items.map((i) => i.productId).filter(Boolean))];
    const inputVariantIds = [...new Set(items.map((i) => i.id).filter(Boolean))];

    const [foundProducts, foundVariants] = await Promise.all([
      prisma.product.findMany({
        where: { id: { in: inputProductIds }, status: "PUBLISHED", isDeleted: false },
        select: {
          id: true,
          name: true,
          categoryId: true,
          brandId: true,
          brand: { select: { name: true } },
          tags: { select: { tag: { select: { slug: true } } } },
          minPricePaise: true,
          maxMrpPaise: true,
          gstRate: true,
          hsnCode: true,
          images: {
            orderBy: [{ isPrimary: "desc" }, { position: "asc" }],
            take: 1,
            select: { publicId: true },
          },
        },
      }),
      prisma.productVariant.findMany({
        where: { id: { in: inputVariantIds }, isActive: true, isDeleted: false },
        select: {
          id: true,
          productId: true,
          pricePaise: true,
          mrpPaise: true,
          sku: true,
          size: true,
          colorName: true,
          inventory: { select: { onHand: true, reserved: true } },
        },
      }),
    ]);

    const productMap = new Map(foundProducts.map((p) => [p.id, p]));
    const variantMap = new Map(foundVariants.map((v) => [v.id, v]));

    // Aggregate quantities by variantId so duplicate array items cannot bypass stock checks
    const aggregatedQtyByVariant = new Map<string, number>();
    for (const item of items) {
      const dbProduct = productMap.get(item.productId);
      const dbVariant = variantMap.get(item.id);
      if (!dbProduct || !dbVariant || dbVariant.productId !== dbProduct.id) {
        throw new AppError(
          422,
          "PRODUCT_UNAVAILABLE",
          `"${item.name}" is no longer available for purchase.`,
        );
      }
      aggregatedQtyByVariant.set(item.id, (aggregatedQtyByVariant.get(item.id) ?? 0) + item.quantity);
    }

    // Verify available stock (onHand - reserved) for each variant
    for (const [variantId, totalQty] of aggregatedQtyByVariant.entries()) {
      const dbVariant = variantMap.get(variantId)!;
      const dbProduct = productMap.get(dbVariant.productId)!;
      const stockAvailable = dbVariant.inventory
        ? Math.max(0, dbVariant.inventory.onHand - dbVariant.inventory.reserved)
        : 0;

      if (stockAvailable < totalQty) {
        const variantLabel = [dbVariant.colorName, dbVariant.size].filter(Boolean).join(" / ");
        throw new AppError(
          409,
          "OUT_OF_STOCK",
          `"${dbProduct.name}${variantLabel ? ` (${variantLabel})` : ""}" is out of stock (${stockAvailable} available, requested ${totalQty}).`,
        );
      }
    }

    // Build canonical DB-backed merged items for unified pricing evaluation
    const mergedPricingMap = new Map<string, DbCartItemInput>();
    for (const item of items) {
      const dbProduct = productMap.get(item.productId)!;
      const dbVariant = variantMap.get(item.id)!;
      const existing = mergedPricingMap.get(dbVariant.id);
      if (existing) {
        existing.quantity += item.quantity;
      } else {
        mergedPricingMap.set(dbVariant.id, {
          id: dbVariant.id,
          productId: dbProduct.id,
          variantId: dbVariant.id,
          categoryId: dbProduct.categoryId,
          brandId: dbProduct.brandId,
          tags: dbProduct.tags.map((t) => t.tag.slug),
          unitPricePaise: dbVariant.pricePaise,
          unitMrpPaise: dbVariant.mrpPaise,
          quantity: item.quantity,
        });
      }
    }

    const { pricing } = await evaluateServerCartPricing({
      items: Array.from(mergedPricingMap.values()),
      couponCode,
      userId,
      isAuthenticatedUser: Boolean(session?.user),
      strictCoupon: true,
    });

    const mrpTotalPaise = pricing.mrpTotalPaise;
    const subtotalPaise = pricing.subtotalPaise;
    const itemDiscountPaise = Math.max(0, mrpTotalPaise - subtotalPaise);
    const couponDiscountPaise = pricing.couponDiscountPaise;
    const validatedCouponCode = pricing.appliedCoupon?.code ?? null;
    const shippingPaise = pricing.shippingPaise;

    const baseLineSubtotalPaise = pricing.lines.reduce((acc, l) => acc + l.lineFinalPaise, 0);
    const taxableSubtotalPaise = Math.max(0, subtotalPaise - couponDiscountPaise);
    const comboRatio = baseLineSubtotalPaise > 0 ? subtotalPaise / baseLineSubtotalPaise : 1;
    const taxDiscountRatio = baseLineSubtotalPaise > 0 ? taxableSubtotalPaise / baseLineSubtotalPaise : 1;

    const itemsWithTax = pricing.lines.map((line) => {
      const dbProduct = productMap.get(line.item.productId)!;
      const dbVariant = variantMap.get(line.item.variantId)!;
      const itemTaxPaise = Math.round(line.lineFinalPaise * taxDiscountRatio * (dbProduct.gstRate / 100));
      const adjustedLineTotalPaise = Math.round(line.lineFinalPaise * comboRatio);
      const canonicalImageUrl = imageUrl(dbProduct.images[0]?.publicId, 400);

      return {
        productId: dbProduct.id,
        variantId: dbVariant.id,
        productName: dbProduct.name,
        brandName: dbProduct.brand?.name || null,
        variantLabel: [dbVariant.colorName, dbVariant.size].filter(Boolean).join(" / ") || "Standard",
        sku: dbVariant.sku,
        unitPricePaise: dbVariant.pricePaise,
        unitMrpPaise: dbVariant.mrpPaise,
        lineDiscountPaise: Math.max(0, line.lineMrpPaise - adjustedLineTotalPaise),
        gstRate: dbProduct.gstRate,
        hsnCode: dbProduct.hsnCode || "61091000",
        itemTaxPaise,
        quantity: line.item.quantity,
        lineFinalPaise: adjustedLineTotalPaise,
        imageUrl: canonicalImageUrl,
      };
    });

    const orderTaxPaise = itemsWithTax.reduce((acc, item) => acc + item.itemTaxPaise, 0);
    const totalPaise = taxableSubtotalPaise + orderTaxPaise + shippingPaise;
    if (totalPaise < 100) {
      throw new AppError(422, "MIN_ORDER_AMOUNT", "Minimum payable order amount is ₹1.");
    }
    const reservedUntil = new Date(Date.now() + RESERVATION_MINUTES * 60 * 1000);

    // Collision-free sequential order number from PostgreSQL sequence
    if (!orderSeqEnsured) {
      await prisma.$executeRaw`CREATE SEQUENCE IF NOT EXISTS order_number_seq START WITH 1000`;
      orderSeqEnsured = true;
    }
    const seqRows = await prisma.$queryRaw<Array<{ seq: bigint }>>`SELECT nextval('order_number_seq') AS seq`;
    const seqNum = Number(seqRows[0]?.seq ?? Date.now() % 1_000_000);
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const orderNumber = `GM-${dateStr}-${String(seqNum).padStart(6, "0")}`;

    const normalizedShippingAddress = {
      ...shippingAddress,
      phone: normalizedPhone,
    };

    const order = await prisma.$transaction(async (tx) => {
      // Atomically reserve inventory for each variant before creating the order
      for (const [variantId, totalQty] of aggregatedQtyByVariant.entries()) {
        const reservedCount = await tx.$executeRaw`
          UPDATE "Inventory"
          SET "reserved" = "reserved" + ${totalQty}, "updatedAt" = NOW()
          WHERE "variantId" = ${variantId}
            AND ("onHand" - "reserved") >= ${totalQty}
        `;
        if (reservedCount === 0) {
          const dbVariant = variantMap.get(variantId)!;
          const dbProduct = productMap.get(dbVariant.productId)!;
          throw new AppError(
            409,
            "OUT_OF_STOCK",
            `"${dbProduct.name}" no longer has enough available stock.`,
          );
        }
      }

      const created = await tx.order.create({
        data: {
          number: orderNumber,
          userId,
          status: "PENDING_PAYMENT",
          currency: "INR",
          mrpTotalPaise,
          subtotalPaise,
          itemDiscountPaise,
          couponDiscountPaise,
          shippingPaise,
          taxPaise: orderTaxPaise,
          totalPaise,
          couponCode: validatedCouponCode,
          email: customerEmail,
          phone: customerPhone,
          shippingAddress: normalizedShippingAddress as unknown as Prisma.InputJsonValue,
          billingAddress: normalizedShippingAddress as unknown as Prisma.InputJsonValue,
          customerNote: customerNote || null,
          reservedUntil,
          ...(idempotencyKey ? { idempotencyKey } : {}),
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
          reservations: {
            create: Array.from(aggregatedQtyByVariant.entries()).map(([variantId, quantity]) => ({
              variantId,
              quantity,
              status: "ACTIVE",
              expiresAt: reservedUntil,
            })),
          },
          statusHistory: {
            create: {
              fromStatus: null,
              toStatus: "PENDING_PAYMENT",
              note: `Order placed via online checkout (${paymentMethod})`,
            },
          },
          payments: {
            create: {
              provider: "RAZORPAY",
              providerOrderId: `pending_${randomUUID()}`,
              amountPaise: totalPaise,
              currency: "INR",
              status: "CREATED",
            },
          },
        },
      });

      if (shouldSaveAddress) {
        const existingAddress = await tx.address.findFirst({
          where: { userId, pinCode: shippingAddress.pincode, line1: shippingAddress.street },
        });

        if (!existingAddress) {
          await tx.address.create({
            data: {
              userId,
              fullName: shippingAddress.name,
              phone: normalizedPhone,
              line1: shippingAddress.street,
              city: shippingAddress.city,
              state: shippingAddress.state,
              pinCode: shippingAddress.pincode,
              isDefault: true,
            },
          });
        }
      }

      return created;
    });

    return apiSuccess(
      {
        orderId: order.id,
        orderNumber: order.number,
        orderAccessToken: createOrderAccessToken(order.id, order.number),
        totalPaise: order.totalPaise,
        status: order.status,
      },
      201,
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return handleApiError(
        new AppError(409, "CONCURRENT_ORDER", "Order request is already being processed. Please retry."),
      );
    }
    return handleApiError(error);
  }
}
