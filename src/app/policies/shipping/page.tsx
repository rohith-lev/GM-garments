import type { Metadata } from "next";
import { STORE_POLICY_INFO } from "@/lib/config/policies";

export const metadata: Metadata = {
  title: "Shipping & Delivery Policy",
  description: `Dispatch timelines, shipping charges, and delivery coverage for ${STORE_POLICY_INFO.legalName}.`,
};

export default function ShippingPolicyPage() {
  return (
    <div className="space-y-5 text-sm leading-relaxed text-ink">
      <header className="border-b border-line pb-4">
        <h1 className="text-2xl font-black text-ink">Shipping &amp; Delivery Policy</h1>
        <p className="mt-1 text-xs text-muted">
          Last updated: {STORE_POLICY_INFO.lastUpdated} • {STORE_POLICY_INFO.legalName}
        </p>
      </header>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">1. Order Processing &amp; Dispatch</h2>
        <p className="text-xs text-muted">
          All confirmed orders are quality-checked, packed, and dispatched from our Tirupur warehouse within{" "}
          <strong>{STORE_POLICY_INFO.dispatchDays}</strong> (excluding Sundays and public holidays).
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">2. Estimated Delivery Timelines</h2>
        <ul className="list-disc pl-5 text-xs text-muted space-y-1">
          <li>
            <strong>Tamil Nadu:</strong> {STORE_POLICY_INFO.deliveryDaysTN}
          </li>
          <li>
            <strong>Rest of India:</strong> {STORE_POLICY_INFO.deliveryDaysIndia}
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">3. Shipping Charges</h2>
        <p className="text-xs text-muted">
          Orders with a subtotal of <strong>₹{STORE_POLICY_INFO.freeShippingThresholdRupees} or more</strong> qualify for{" "}
          <strong>FREE nationwide shipping</strong>. For orders below ₹{STORE_POLICY_INFO.freeShippingThresholdRupees}, a
          flat shipping fee of <strong>₹{STORE_POLICY_INFO.shippingFeeRupees}</strong> applies.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">4. Order Tracking</h2>
        <p className="text-xs text-muted">
          Once dispatched, courier partner and tracking details (AWB number) are updated on your order page under{" "}
          <strong>My Account → Orders</strong>.
        </p>
      </section>
    </div>
  );
}

