import type { Metadata } from "next";
import Script from "next/script";
import { CheckoutClient } from "@/components/checkout/checkout-client";

export const metadata: Metadata = {
  title: "Checkout",
  description: "Secure online checkout for GM Garments surplus store.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const params = await searchParams;
  const isBuyNowMode = params.mode === "buy-now";

  return (
    <div className="min-h-screen bg-page">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <CheckoutClient isBuyNowMode={isBuyNowMode} />
    </div>
  );
}

