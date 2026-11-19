import type { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getCustomerSession } from "@/lib/auth/session";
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
  paymentMethod: z.enum(["RAZORPAY", "UPI", "CARD", "NETBANKING"]).default("RAZORPAY"),
  couponCode: z.string().nullish(),
  customerNote: z.string().nullish(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await readJson(request);
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) return handleApiError(parsed.error);

    const { items, shippingAddress, paymentMethod, couponCode, customerNote } = parsed.data;

    // Identify customer
    const session = await getCustomerSession();
    let userId: string;
    let customerEmail: string;
    let customerPhone: string;

    if (session?.user) {
      userId = session.user.id;
      customerEmail = session.user.email || `${shippingAddress.phone}@gmgarments.local`;
      customerPhone = session.user.phone || shippingAddress.phone;
    } else {
      // Find or create customer by phone
      let user = await prisma.user.findFirst({
        where: { phone: shippingAddress.phone },
      });

      if (!user) {
        user = await prisma.user.create({
          data: {
            phone: shippingAddress.phone,
            name: shippingAddress.name,
            role: "CUSTOMER",
            phoneVerifiedAt: new Date(),
          },
        });
      }
      userId = user.id;
      customerEmail = user.email || `${shippingAddress.phone}@gmgarments.local`;
      customerPhone = shippingAddress.phone;
    }

    // Calculate totals
    const mrpTotalPaise = items.reduce((acc, item) => acc + item.mrpPaise * item.quantity, 0);
    const subtotalPaise = items.reduce((acc, item) => acc + item.pricePaise * item.quantity, 0);
    const itemDiscountPaise = Math.max(0, mrpTotalPaise - subtotalPaise);

    // Free shipping threshold ₹999
    const shippingPaise = subtotalPaise >= 99900 ? 0 : 4900;
    const totalPaise = subtotalPaise + shippingPaise;

    // Order number
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const orderNumber = `GM-${dateStr}-${randomSuffix}`;

    // Validate existing product and variant IDs to prevent foreign key errors
    const inputProductIds = items.map((i) => i.productId).filter(Boolean);
    const inputVariantIds = items.map((i) => i.id).filter(Boolean);

    const [foundProducts, foundVariants] = await Promise.all([
      prisma.product.findMany({ where: { id: { in: inputProductIds } }, select: { id: true } }),
      prisma.productVariant.findMany({ where: { id: { in: inputVariantIds } }, select: { id: true } }),
    ]);

    const validProductIds = new Set(foundProducts.map((p) => p.id));
    const validVariantIds = new Set(foundVariants.map((v) => v.id));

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
          couponDiscountPaise: 0,
          shippingPaise,
          totalPaise,
          couponCode: couponCode || null,
          email: customerEmail,
          phone: customerPhone,
          shippingAddress: shippingAddress as any,
          billingAddress: shippingAddress as any,
          customerNote: customerNote || null,
          items: {
            create: items.map((item) => ({
              productId: validProductIds.has(item.productId) ? item.productId : null,
              variantId: validVariantIds.has(item.id) ? item.id : null,
              productName: item.name,
              brandName: item.brandName || null,
              variantLabel: [item.colorName, item.size].filter(Boolean).join(" / ") || "Standard",
              sku: item.sku,
              unitPricePaise: item.pricePaise,
              unitMrpPaise: item.mrpPaise,
              lineDiscountPaise: Math.max(0, item.mrpPaise - item.pricePaise) * item.quantity,
              taxRate: 5,
              taxPaise: Math.round(item.pricePaise * item.quantity * 0.05),
              quantity: item.quantity,
              totalPaise: item.pricePaise * item.quantity,
              imageUrl: item.imageUrl,
              hsnCode: "61091000",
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

