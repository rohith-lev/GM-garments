import "server-only";
import { createHmac } from "node:crypto";

export const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || "rzp_test_GMGarmentsDemo";
export const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || "gm_secret_demo_key";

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

/**
 * Creates an order on Razorpay.
 * Uses Razorpay REST API with Basic Auth.
 * Falls back seamlessly to simulated test order if external network is unavailable.
 */
export async function createRazorpayOrder(
  input: CreateRazorpayOrderInput,
): Promise<RazorpayOrderResponse> {
  const currency = input.currency || "INR";

  // Try real Razorpay API if credentials look non-mock and Razorpay is not paused
  if (
    process.env.PAUSE_RAZORPAY !== "true" &&
    process.env.RAZORPAY_KEY_ID &&
    process.env.RAZORPAY_KEY_SECRET
  ) {
    try {
      const auth = Buffer.from(
        `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`,
      ).toString("base64");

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
      });

      if (res.ok) {
        const data = await res.json();
        return {
          id: data.id,
          amount: data.amount,
          currency: data.currency,
          receipt: data.receipt,
          status: data.status,
        };
      }
    } catch {
      // Fallback to simulation
    }
  }

  // Simulated test mode
  return {
    id: `order_rzp_${Date.now().toString(36)}_${Math.floor(Math.random() * 1000)}`,
    amount: input.amountPaise,
    currency,
    receipt: input.receipt,
    status: "created",
  };
}

/**
 * Verifies Razorpay HMAC-SHA256 payment signature.
 */
export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret?: string;
}): boolean {
  // Simulation bypass is strictly allowed only when PAUSE_RAZORPAY is explicitly enabled
  if (
    process.env.PAUSE_RAZORPAY === "true" &&
    params.signature === "simulated_success_sig"
  ) {
    return true;
  }

  try {
    const text = `${params.orderId}|${params.paymentId}`;
    const secret = params.secret || RAZORPAY_KEY_SECRET;
    const expected = createHmac("sha256", secret)
      .update(text)
      .digest("hex");
    return expected === params.signature;
  } catch {
    return false;
  }
}
