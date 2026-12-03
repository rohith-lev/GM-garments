import type { Metadata } from "next";
import { STORE_POLICY_INFO } from "@/lib/config/policies";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy",
  description: `Order cancellation, return, exchange, and refund policy for ${STORE_POLICY_INFO.legalName}.`,
};

export default function RefundPolicyPage() {
  return (
    <div className="space-y-5 text-sm leading-relaxed text-ink">
      <header className="border-b border-line pb-4">
        <h1 className="text-2xl font-black text-ink">Refund, Return &amp; Cancellation Policy</h1>
        <p className="mt-1 text-xs text-muted">
          Last updated: {STORE_POLICY_INFO.lastUpdated} • {STORE_POLICY_INFO.legalName}
        </p>
      </header>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">1. Order Cancellation</h2>
        <p className="text-xs text-muted">
          You may cancel an order before it is packed or dispatched from our Tirupur warehouse by contacting us at{" "}
          <strong>{STORE_POLICY_INFO.email}</strong> or <strong>{STORE_POLICY_INFO.phone}</strong> with your Order
          Number. Once an order has been shipped, it cannot be cancelled, though it remains eligible for a return after
          delivery as outlined below.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">2. Returns &amp; Replacements (Damaged / Defective Items Only — {STORE_POLICY_INFO.returnWindowDays} Days)</h2>
        <p className="text-xs text-muted">
          Returns or replacements are accepted <strong>only if the delivered product is damaged, defective, or incorrect</strong>.
          You must raise a return request within <strong>{STORE_POLICY_INFO.returnWindowDays} days</strong> of delivery
          subject to the following conditions:
        </p>
        <ul className="list-disc pl-5 text-xs text-muted space-y-1">
          <li>The product arrived physically damaged, torn, defective, or differs from the ordered item.</li>
          <li>The item is unused, unwashed, unworn, and returned with all original tags and packaging intact.</li>
          <li>Please share clear photos or a continuous unboxing video within 48 hours of delivery so our team can verify and approve the return quickly.</li>
          <li>Returns for non-damaged items (such as change of mind) are not accepted.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">3. Refund Processing Timeline</h2>
        <p className="text-xs text-muted">
          Once your cancellation is confirmed or your returned item passes quality inspection, the refund is initiated
          within 2 business days and credited back to your <strong>original payment method</strong> (UPI, Card, or
          NetBanking via Razorpay) within <strong>{STORE_POLICY_INFO.refundProcessingDays}</strong>.
        </p>
      </section>

      <section className="space-y-1 border-t border-line pt-4 text-xs text-muted">
        <p className="font-bold text-ink">Need to initiate a return or cancellation?</p>
        <p>
          Email <strong>{STORE_POLICY_INFO.email}</strong> or call <strong>{STORE_POLICY_INFO.phone}</strong> (
          {STORE_POLICY_INFO.supportHours}).
        </p>
      </section>
    </div>
  );
}

