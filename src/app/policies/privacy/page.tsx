import type { Metadata } from "next";
import { STORE_POLICY_INFO } from "@/lib/config/policies";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: `How ${STORE_POLICY_INFO.legalName} collects, uses, and protects your personal information.`,
};

export default function PrivacyPolicyPage() {
  return (
    <div className="space-y-5 text-sm leading-relaxed text-ink">
      <header className="border-b border-line pb-4">
        <h1 className="text-2xl font-black text-ink">Privacy Policy</h1>
        <p className="mt-1 text-xs text-muted">
          Last updated: {STORE_POLICY_INFO.lastUpdated} • {STORE_POLICY_INFO.legalName}
        </p>
      </header>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">1. Information We Collect</h2>
        <p className="text-xs text-muted">
          When you sign in or place an order with <strong>{STORE_POLICY_INFO.legalName}</strong>, we collect only the
          information necessary to fulfill your order and provide customer support:
        </p>
        <ul className="list-disc pl-5 text-xs text-muted space-y-1">
          <li>Full name and 10-digit mobile number (for OTP authentication and SMS delivery updates).</li>
          <li>Optional email address (for order confirmations and invoices).</li>
          <li>Shipping address and PIN code (to verify serviceability and deliver shipments).</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">2. Payment Security (Razorpay)</h2>
        <p className="text-xs text-muted">
          All online payments are processed securely by <strong>Razorpay</strong> over encrypted HTTPS connections.{" "}
          {STORE_POLICY_INFO.legalName} does <strong>not</strong> store your credit/debit card numbers, CVV, or UPI PIN
          on our servers.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">3. How We Use Your Data</h2>
        <p className="text-xs text-muted">
          Your contact and shipping details are used strictly to process orders, share courier tracking updates, issue
          GST invoices, and send promotional updates when opted in. We never sell or rent your personal information to
          third parties.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-ink">4. Data Requests &amp; Contact</h2>
        <p className="text-xs text-muted">
          To request correction or deletion of your account information, please email{" "}
          <strong>{STORE_POLICY_INFO.email}</strong> or call <strong>{STORE_POLICY_INFO.phone}</strong>.
        </p>
      </section>
    </div>
  );
}

