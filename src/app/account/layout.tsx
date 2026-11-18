import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { Wordmark } from "@/components/layout/wordmark";
import { getCustomerSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Account",
};

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const session = await getCustomerSession();
  if (!session) redirect("/login?next=/account");

  return (
    <div className="min-h-screen bg-page">
      <header className="on-dark bg-ink">
        <div className="container-page flex min-h-14 items-center justify-between gap-3 md:h-16">
          <Wordmark onDark />
          <nav aria-label="Account" className="flex items-center gap-1">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center rounded-control px-3 text-xs font-semibold text-white hover:text-gold"
            >
              Store
            </Link>
            <SignOutButton redirectTo="/" />
          </nav>
        </div>
      </header>

      <div className="container-page py-6 md:py-10">
        <main id="main-content">{children}</main>
      </div>
    </div>
  );
}
