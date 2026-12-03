import Link from "next/link";
import { StorefrontHeader } from "@/components/layout/storefront-header";
import { StorefrontFooter } from "@/components/layout/storefront-footer";

const POLICY_NAV = [
  { href: "/policies/contact", label: "Contact Us" },
  { href: "/policies/shipping", label: "Shipping Policy" },
  { href: "/policies/refund", label: "Refund & Cancellation" },
  { href: "/policies/terms", label: "Terms & Conditions" },
  { href: "/policies/privacy", label: "Privacy Policy" },
];

export default function PoliciesLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-page flex flex-col">
      <StorefrontHeader />
      <main id="main-content" className="flex-1 container-page py-8 md:py-12">
        <nav
          aria-label="Policy Navigation"
          className="mb-6 flex flex-wrap gap-2 border-b border-line pb-4"
        >
          {POLICY_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-ink hover:border-gold hover:text-gold-dark transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <article className="mx-auto max-w-4xl rounded-card border border-line bg-surface p-6 md:p-10 shadow-xs">
          {children}
        </article>
      </main>
      <StorefrontFooter />
    </div>
  );
}

