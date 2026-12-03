import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";

import { ClientRedirect } from "@/components/auth/client-redirect";
import { CustomerLoginForm } from "@/components/auth/customer-login-form";
import { Wordmark } from "@/components/layout/wordmark";
import { getCustomerSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Login",
  description: "Sign in to your GM Garments account with a one-time code.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await getCustomerSession();
  const params = await searchParams;
  const next =
    params.next?.startsWith("/") && !params.next.startsWith("//") && !params.next.startsWith("/\\")
      ? params.next
      : "/account";

  if (session) {
    return <ClientRedirect to={next} />;
  }

  return (
    <main id="main-content" className="min-h-screen bg-page">
      <header className="on-dark bg-ink">
        <div className="container-page flex h-14 items-center justify-between md:h-16">
          <Wordmark onDark />
          <Link
            href="/"
            className="inline-flex min-h-11 items-center px-2 text-xs font-semibold text-white hover:text-gold"
          >
            Back to store
          </Link>
        </div>
      </header>

      <div className="container-page grid min-h-[calc(100vh-56px)] items-start gap-8 py-8 md:min-h-[calc(100vh-64px)] md:grid-cols-[0.9fr_1.1fr] md:items-center md:py-12">
        <section className="hidden rounded-card border border-gold/20 bg-ink p-8 text-white md:block">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            One account. Every order.
          </p>
          <h1 className="mt-4 text-3xl font-bold leading-tight">
            Sign in without another password.
          </h1>
          <p className="mt-3 text-sm leading-6 text-white/70">
            Use your mobile number or email. We will send a short verification code, then keep your
            addresses, orders and wishlist in one place.
          </p>
          <div className="mt-8 space-y-4 border-t border-gold/20 pt-6">
            <div className="flex gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full border border-gold/40 text-primary">
                <ShieldCheck aria-hidden="true" className="size-4" />
              </span>
              <div>
                <p className="text-sm font-semibold">Secure by design</p>
                <p className="mt-0.5 text-xs leading-5 text-white/60">
                  Codes expire quickly and every attempt is rate-limited.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-md rounded-card border border-line bg-surface p-5 md:p-8">
          <h1 className="text-2xl font-bold text-ink">Sign in or create an account</h1>
          <p className="mt-1 text-sm leading-5 text-muted">
            Enter your phone number or email to receive a one-time code.
          </p>
          <div className="mt-6">
            <CustomerLoginForm next={next} />
          </div>
          <p className="mt-6 border-t border-line pt-4 text-center text-xs text-muted">
            Store staff?{" "}
            <Link href="/admin/login" className="font-semibold text-ink underline underline-offset-2">
              Admin sign in
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
