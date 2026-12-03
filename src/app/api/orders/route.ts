import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCustomerSession } from "@/lib/auth/session";
import { assertSameOrigin } from "@/lib/security/origin";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { requestMeta } from "@/lib/security/request-meta";
import { apiSuccess, handleApiError, readJson } from "@/lib/utils/api";
import { AppError } from "@/lib/utils/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
  ).min(1, "Order must contain at least one item"),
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
});

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const meta = requestMeta(request);
    if (meta.ipHash) {
      await consumeRateLimit({
        key: `order:create:${meta.ipHash}`,
        limit: 25,
        windowSeconds: 10 * 60,
      });
    }

    const body = await readJson(request);
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    const { items, shippingAddress, email: checkoutEmail, paymentMethod, couponCode, customerNote } = parsed.data;
    const normalizedCheckoutEmail = checkoutEmail?.trim().toLowerCase() || null;

    // Check pincode serviceability
    const serviceablePin = await prisma.deliveryPincode.findFirst({
      where: { pinCode: shippingAddress.pincode, isActive: true },
    });
    const isValidIndianPinFormat = /^[1-8][0-9]{5}$/.test(shippingAddress.pincode);
    if (!serviceablePin && !isValidIndianPinFormat) {
      throw new AppError(422, "UNSERVICEABLE_PINCODE", `Delivery is not currently available to PIN code ${shippingAddress.pincode}.`);
    }

    // Identify customer
    const session = await getCustomerSession();
    let userId: string;
    let customerEmail: string;
    let customerPhone: string;

    if (session?.user) {
      userId = session.user.id;
      customerEmail = normalizedCheckoutEmail || session.user.email || `${shippingAddress.phone}@gmgarments.local`;
      customerPhone = session.user.phone || shippingAddress.phone;

      // Save email/name back to customer's profile if missing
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
      // Find or create customer by phone
      let user = await prisma.user.findFirst({
        where: { phone: shippingAddress.phone },
      });

      const canAssignEmail = normalizedCheckoutEmail
        ? !(await prisma.user.findUnique({ where: { email: normalizedCheckoutEmail }, select: { id: true } }))
        : false;

      if (!user) {
        user = await prisma.user.create({
          data: {
            phone: shippingAddress.phone,
            name: shippingAddress.name,
            ...(canAssignEmail ? { email: normalizedCheckoutEmail } : {}),
            role: "CUSTOMER",
            phoneVerifiedAt: new Date(),
          },
        });
      } else if (canAssignEmail && !user.email) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            email: normalizedCheckoutEmail,
            ...(!user.name && shippingAddress.name ? { name: shippingAddress.name } : {}),
          },
        });
      }
      userId = user.id;
      customerEmail = normalizedCheckoutEmail || user.email || `${shippingAddress.phone}@gmgarments.local`;
      customerPhone = shippingAddress.phone;
    }

    // Validate existing product and variant IDs to prevent foreign key errors and price tampering
    const inputProductIds = items.map((i) => i.productId).filter(Boolean);
    const inputVariantIds = items.map((i) => i.id).filter(Boolean);

    const [foundProducts, foundVariants] = await Promise.all([
      prisma.product.findMany({
        where: { id: { in: inputProductIds }, status: "PUBLISHED", isDeleted: false },
        select: { id: true, name: true, minPricePaise: true, maxMrpPaise: true, gstRate: true, hsnCode: true },
      }),
      prisma.productVariant.findMany({
        where: { id: { in: inputVariantIds }, isActive: true },
        select: {
          id: true,
          productId: true,
          pricePaise: true,
          mrpPaise: true,
          sku: true,
          size: true,
          colorName: true,
          inventory: { select: { onHand: true } },
        },
      }),
    ]);

    const productMap = new Map(foundProducts.map((p) => [p.id, p]));
    const variantMap = new Map(foundVariants.map((v) => [v.id, v]));

    // Ensure every ordered item corresponds to an active, published product & matching variant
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
    }

    // Verify stock availability on hand (guards against overselling & negative stock)
    for (const item of items) {
      const dbVariant = variantMap.get(item.id);
      if (dbVariant?.inventory) {
        const stockAvailable = dbVariant.inventory.onHand;
        if (stockAvailable < item.quantity) {
          const variantLabel = [dbVariant.colorName, dbVariant.size].filter(Boolean).join(" / ");
          throw new AppError(
            409,
            "OUT_OF_STOCK",
            `"${item.name}${variantLabel ? ` (${variantLabel})` : ""}" is out of stock (${stockAvailable} available, requested ${item.quantity}).`,
          );
        }
      }
    }

    // Securely compute verified line items and totals directly from database records
    const verifiedItems = items.map((item) => {
      const dbVariant = variantMap.get(item.id);
      const dbProduct = productMap.get(item.productId);

      // Canonical prices from database records (guards against client-side price tampering)
      const canonicalUnitPrice = dbVariant?.pricePaise ?? dbProduct?.minPricePaise ?? item.pricePaise;
      const canonicalUnitMrp = dbVariant?.mrpPaise ?? dbProduct?.maxMrpPaise ?? Math.max(item.mrpPaise, canonicalUnitPrice);

      return {
        ...item,
        verifiedUnitPricePaise: canonicalUnitPrice,
        verifiedUnitMrpPaise: canonicalUnitMrp,
        gstRate: dbProduct?.gstRate ?? 5,
        hsnCode: dbProduct?.hsnCode || "61091000",
        validProductId: dbProduct ? dbProduct.id : null,
        validVariantId: dbVariant ? dbVariant.id : null,
      };
    });

    // Calculate totals from database-verified prices
    const mrpTotalPaise = verifiedItems.reduce((acc, item) => acc + item.verifiedUnitMrpPaise * item.quantity, 0);
    const subtotalPaise = verifiedItems.reduce((acc, item) => acc + item.verifiedUnitPricePaise * item.quantity, 0);
    const itemDiscountPaise = Math.max(0, mrpTotalPaise - subtotalPaise);

    // Free shipping threshold ₹999
    const shippingPaise = subtotalPaise >= 99900 ? 0 : 4900;

    // Securely evaluate coupon discount if couponCode is provided
    let couponDiscountPaise = 0;
    let validatedCouponCode: string | null = null;

    if (couponCode) {
      const normalizedCode = couponCode.trim().toUpperCase();
      const now = new Date();
      const dbCoupon = await prisma.coupon.findFirst({
        where: {
          code: normalizedCode,
          isActive: true,
          startsAt: { lte: now },
          OR: [{ endsAt: null }, { endsAt: { gte: now } }],
        },
      });

      if (dbCoupon) {
        const isExhausted = dbCoupon.maxUses != null && dbCoupon.usedCount >= dbCoupon.maxUses;
        const meetsMinCart = !dbCoupon.minCartPaise || subtotalPaise >= dbCoupon.minCartPaise;

        let withinUserLimit = true;
        if (dbCoupon.maxUsesPerUser != null) {
          const userRedemptions = await prisma.order.count({
            where: {
              userId,
              couponCode: dbCoupon.code,
              status: { notIn: ["CANCELLED", "PENDING_PAYMENT"] },
            },
          });
          withinUserLimit = userRedemptions < dbCoupon.maxUsesPerUser;
        }

        if (!isExhausted && meetsMinCart && withinUserLimit) {
          validatedCouponCode = dbCoupon.code;
          if (dbCoupon.discountType === "PERCENT" && dbCoupon.valuePercent) {
            couponDiscountPaise = Math.round((subtotalPaise * dbCoupon.valuePercent) / 100);
          } else if (dbCoupon.discountType === "FLAT" && dbCoupon.valuePaise) {
            couponDiscountPaise = dbCoupon.valuePaise;
          }

          if (dbCoupon.maxDiscountPaise && couponDiscountPaise > dbCoupon.maxDiscountPaise) {
            couponDiscountPaise = dbCoupon.maxDiscountPaise;
          }

          couponDiscountPaise = Math.min(subtotalPaise, Math.max(0, couponDiscountPaise));
        }
      }
    }

    const taxableSubtotalPaise = Math.max(0, subtotalPaise - couponDiscountPaise);
    const discountRatio = subtotalPaise > 0 ? taxableSubtotalPaise / subtotalPaise : 1;
    const itemsWithTax = verifiedItems.map((item) => {
      const lineTotal = item.verifiedUnitPricePaise * item.quantity;
      const itemTaxPaise = Math.round(lineTotal * discountRatio * (item.gstRate / 100));
      return { ...item, itemTaxPaise };
    });
    const orderTaxPaise = itemsWithTax.reduce((acc, item) => acc + item.itemTaxPaise, 0);
    const totalPaise = taxableSubtotalPaise + orderTaxPaise + shippingPaise;

    // Order number
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `GM-${dateStr}-${randomSuffix}`;

    const order = await prisma.$transaction(async (tx) => {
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
          shippingAddress: shippingAddress as any,
          billingAddress: shippingAddress as any,
          customerNote: customerNote || null,
          items: {
            create: itemsWithTax.map((item) => ({
              productId: item.validProductId,
              variantId: item.validVariantId,
              productName: item.name,
              brandName: item.brandName || null,
              variantLabel: [item.colorName, item.size].filter(Boolean).join(" / ") || "Standard",
              sku: item.sku,
              unitPricePaise: item.verifiedUnitPricePaise,
              unitMrpPaise: item.verifiedUnitMrpPaise,
              lineDiscountPaise: Math.max(0, item.verifiedUnitMrpPaise - item.verifiedUnitPricePaise) * item.quantity,
              taxRate: item.gstRate,
              taxPaise: item.itemTaxPaise,
              quantity: item.quantity,
              totalPaise: item.verifiedUnitPricePaise * item.quantity,
              imageUrl: item.imageUrl,
              hsnCode: item.hsnCode,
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
              providerOrderId: `order_sim_${Date.now()}`,
              amountPaise: totalPaise,
              currency: "INR",
              status: "CREATED",
            },
          },
        },
      });

      // Save address for user if not exists
      const existingAddress = await tx.address.findFirst({
        where: { userId, pinCode: shippingAddress.pincode, line1: shippingAddress.street },
      });

      if (!existingAddress) {
        await tx.address.create({
          data: {
            userId,
            fullName: shippingAddress.name,
            phone: shippingAddress.phone,
            line1: shippingAddress.street,
            city: shippingAddress.city,
            state: shippingAddress.state,
            pinCode: shippingAddress.pincode,
            isDefault: true,
          },
        });
      }

      return created;
    });

    return apiSuccess(
      {
        orderId: order.id,
        orderNumber: order.number,
        totalPaise: order.totalPaise,
        status: order.status,
      },
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}

