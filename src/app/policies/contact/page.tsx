import type { Metadata } from "next";
import { MapPin, Mail, Phone, Clock, Building2 } from "lucide-react";
import { STORE_POLICY_INFO } from "@/lib/config/policies";

export const metadata: Metadata = {
  title: "Contact Us",
  description: `Contact ${STORE_POLICY_INFO.legalName} in Tirupur for order support, sizing help, and wholesale inquiries.`,
};

export default function ContactPolicyPage() {
  return (
    <div className="space-y-6 text-sm leading-relaxed text-ink">
      <header className="border-b border-line pb-4">
        <h1 className="text-2xl font-black text-ink">Contact Us</h1>
        <p className="mt-1 text-xs text-muted">
          Reach out to {STORE_POLICY_INFO.tradeName} for order tracking, returns, or bulk wholesale inquiries.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-line bg-page p-4 space-y-1.5">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-dark">
            <Building2 className="size-4" />
            Registered Business Name
          </p>
          <p className="font-bold text-ink">{STORE_POLICY_INFO.legalName}</p>
          <p className="text-xs text-muted">{STORE_POLICY_INFO.tradeName}</p>
        </div>

        <div className="rounded-lg border border-line bg-page p-4 space-y-1.5">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-dark">
            <MapPin className="size-4" />
            Operating Address
          </p>
          <p className="text-xs font-medium text-ink">{STORE_POLICY_INFO.address}</p>
        </div>

        <div className="rounded-lg border border-line bg-page p-4 space-y-1.5">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-dark">
            <Mail className="size-4" />
            Customer Support Email
          </p>
          <a
            href={`mailto:${STORE_POLICY_INFO.email}`}
            className="text-sm font-bold text-ink underline underline-offset-2 hover:text-gold-dark"
          >
            {STORE_POLICY_INFO.email}
          </a>
          <p className="text-xs text-muted">Response time: within 24 business hours</p>
        </div>

        <div className="rounded-lg border border-line bg-page p-4 space-y-1.5">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold-dark">
            <Phone className="size-4" />
            Phone &amp; Support Hours
          </p>
          <a
            href={`tel:${STORE_POLICY_INFO.phone.replace(/\s+/g, "")}`}
            className="text-sm font-bold text-ink underline underline-offset-2 hover:text-gold-dark"
          >
            {STORE_POLICY_INFO.phone}
          </a>
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <Clock className="size-3.5" />
            {STORE_POLICY_INFO.supportHours}
          </p>
        </div>
      </div>

      <section className="space-y-2 text-xs text-muted">
        <h2 className="text-sm font-bold text-ink">Order &amp; Payment Assistance</h2>
        <p>
          For faster help regarding an existing order, refund, or delivery update, please include your
          <strong> Order Number</strong> (e.g., GM-YYYYMMDD-XXXX) and registered mobile number when emailing{" "}
          <span className="font-semibold text-ink">{STORE_POLICY_INFO.email}</span>.
        </p>
      </section>
    </div>
  );
}

