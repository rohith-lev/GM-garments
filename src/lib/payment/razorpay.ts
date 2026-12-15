import "server-only";
import { createHmac } from "node:crypto";
import { env, isProduction } from "@/lib/env";
import { hmac, safeEqual } from "@/lib/utils/crypto";
import { AppError } from "@/lib/utils/errors";

export function getRazorpayKeyId(): string {
  return env.RAZORPAY_KEY_ID?.trim() || "";
}

export function createOrderAccessToken(orderId: string, orderNumber: string): string {
  return hmac(`order-access:${orderId}:${orderNumber}`, env.AUTH_SECRET);
}

export function verifyOrderAccessToken(orderId: string, orderNumber: string, token?: string | null): boolean {
  if (!token) return false;
  const expected = createOrderAccessToken(orderId, orderNumber);
  return safeEqual(expected, token);
}

export type CreateRazorpayOrderInput = {
  amountPaise: number;
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
};

export type RazorpayOrderResponse = {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
};

export type RazorpayPaymentDetails = {
  id: string;
  order_id: string;
  amount: number;
  currency: string;
  status: string;
  method?: string;
};

/**
 * Creates an order on Razorpay.
 * In live mode (PAUSE_RAZORPAY=false), fails loudly on missing credentials or API errors
 * rather than silently falling back to a simulated order.
 */
export async function createRazorpayOrder(
  input: CreateRazorpayOrderInput,
): Promise<RazorpayOrderResponse> {
  const currency = input.currency || "INR";

  if (!env.PAUSE_RAZORPAY) {
    const keyId = env.RAZORPAY_KEY_ID?.trim();
    const keySecret = env.RAZORPAY_KEY_SECRET?.trim();
    if (!keyId || !keySecret) {
      throw new AppError(500, "PAYMENT_CONFIG_ERROR", "Razorpay credentials are not configured.");
    }

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: input.amountPaise,
        currency,
        receipt: input.receipt,
        notes: input.notes,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("[razorpay] order creation failed", res.status, errText.slice(0, 500));
      throw new AppError(
        502,
        "RAZORPAY_ORDER_FAILED",
        `Unable to create Razorpay order (${res.status}).`,
      );
    }

    const data = (await res.json()) as RazorpayOrderResponse;
    return {
      id: data.id,
      amount: data.amount,
      currency: data.currency,
      receipt: data.receipt,
      status: data.status,
    };
  }

  // Simulation is strictly disallowed in production builds
  if (isProduction) {
    throw new AppError(
      503,
      "PAYMENT_GATEWAY_PAUSED",
      "Online payments are temporarily paused while payment gateway verification is in progress.",
    );
  }

  return {
    id: `order_rzp_${Date.now().toString(36)}_${Math.floor(Math.random() * 10000)}`,
    amount: input.amountPaise,
    currency,
    receipt: input.receipt,
    status: "created",
  };
}

/**
 * Fetches a Razorpay payment from the Razorpay API to verify captured amount/currency/order_id.
 */
export async function fetchRazorpayPayment(paymentId: string): Promise<RazorpayPaymentDetails> {
  const keyId = env.RAZORPAY_KEY_ID?.trim();
  const keySecret = env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    throw new AppError(500, "PAYMENT_CONFIG_ERROR", "Razorpay credentials are not configured.");
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    method: "GET",
    headers: {
      Authorization: `Basic ${auth}`,
    },
    signal: AbortSignal.timeout(10_000),
  });

  if (!res.ok) {
    throw new AppError(502, "RAZORPAY_PAYMENT_FETCH_FAILED", "Unable to verify payment status with Razorpay.");
  }

  return (await res.json()) as RazorpayPaymentDetails;
}

/**
 * Captures an authorized Razorpay payment before finalizing order fulfillment.
 */
export async function captureRazorpayPayment(
  paymentId: string,
  amountPaise: number,
  currency = "INR",
): Promise<RazorpayPaymentDetails> {
  const keyId = env.RAZORPAY_KEY_ID?.trim();
  const keySecret = env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    throw new AppError(500, "PAYMENT_CONFIG_ERROR", "Razorpay credentials are not configured.");
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const res = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/capture`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ amount: amountPaise, currency }),
      signal: AbortSignal.timeout(10_000),
    },
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    console.error("[razorpay] payment capture failed", res.status, errText.slice(0, 500));
    throw new AppError(502, "RAZORPAY_CAPTURE_FAILED", "Unable to capture payment with Razorpay.");
  }

  return (await res.json()) as RazorpayPaymentDetails;
}

/**
 * Verifies Razorpay HMAC-SHA256 payment signature using constant-time comparison.
 */
export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret?: string;
}): boolean {
  if (
    env.PAUSE_RAZORPAY &&
    !isProduction &&
    params.orderId.startsWith("order_rzp_") &&
    params.signature === "simulated_success_sig"
  ) {
    return true;
  }

  const secret = params.secret?.trim() || env.RAZORPAY_KEY_SECRET?.trim();
  if (!secret) {
    return false;
  }

  const text = `${params.orderId}|${params.paymentId}`;
  const expected = createHmac("sha256", secret).update(text).digest("hex");
  return safeEqual(expected, params.signature);
}

/**
 * Verifies Razorpay webhook signature (`X-Razorpay-Signature`) using constant-time comparison.
 */
export function verifyRazorpayWebhookSignature(rawBody: string, signature: string | null): boolean {
  const webhookSecret = env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!webhookSecret || !signature) return false;
  const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  return safeEqual(expected, signature);
}
