import type { Metadata } from "next";
import { STORE_POLICY_INFO } from "@/lib/config/policies";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: `Terms and conditions for shopping on ${STORE_POLICY_INFO.legalName}.`,
};

export default function TermsPolicyPage() {
  return (
    <div className="space-y-5 text-sm leading-relaxed text-ink">
      <header className="border-b border-line pb-4">
        <h1 className="text-2xl font-black text-ink">Terms &amp; Conditions</h1>
        <p className="mt-1 text-xs text-muted">
          Last updated: {STORE_POLICY_INFO.lastUpdated} • Operated by {STORE_POLICY_INFO.legalName}
        </p>
      </header>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">1. General</h2>
        <p className="text-xs text-muted">
          By accessing or placing an order on this website, operated by <strong>{STORE_POLICY_INFO.legalName}</strong>{" "}
          ({STORE_POLICY_INFO.address}), you agree to be bound by these Terms &amp; Conditions.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">2. Products, Pricing &amp; GST</h2>
        <p className="text-xs text-muted">
          All prices are listed in Indian Rupees (INR / ₹). Applicable Goods and Services Tax (GST) and delivery charges
          (if applicable) are clearly displayed at checkout prior to payment confirmation. We reserve the right to update
          product pricing, offers, and stock availability without prior notice.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">3. Orders &amp; Payments</h2>
        <p className="text-xs text-muted">
          Orders are confirmed only after successful online payment authorization through our payment partner,{" "}
          <strong>Razorpay</strong> (UPI, Cards, NetBanking, Wallets). In the rare event of a payment deduction without
          order confirmation, the amount is automatically refunded per Razorpay&apos;s settlement cycle.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">4. Cancellations, Returns &amp; Shipping</h2>
        <p className="text-xs text-muted">
          Order cancellations, returns, exchanges, and delivery timelines are governed by our Shipping Policy and Refund
          &amp; Cancellation Policy available on this website.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">5. Governing Law &amp; Jurisdiction</h2>
        <p className="text-xs text-muted">
          These Terms &amp; Conditions are governed by the laws of India. Any disputes arising out of transactions on
          this platform shall be subject to the exclusive jurisdiction of the courts in{" "}
          <strong>{STORE_POLICY_INFO.jurisdiction}</strong>.
        </p>
      </section>

      <section className="space-y-1 border-t border-line pt-4 text-xs text-muted">
        <p className="font-bold text-ink">Questions?</p>
        <p>
          Contact us at <strong>{STORE_POLICY_INFO.email}</strong> or{" "}
          <strong>{STORE_POLICY_INFO.phone}</strong>.
        </p>
      </section>
    </div>
  );
}

