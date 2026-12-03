import type { Metadata } from "next";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";

import { AdminLoginForm } from "@/components/auth/admin-login-form";
import { ClientRedirect } from "@/components/auth/client-redirect";
import { Wordmark } from "@/components/layout/wordmark";
import { getAdminSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  const session = await getAdminSession();
  if (session && session.user.role !== "CUSTOMER") {
    return <ClientRedirect to="/admin" />;
  }

  return (
    <main id="main-content" className="on-dark flex min-h-screen flex-col bg-ink">
      <header>
        <div className="container-page flex h-16 items-center justify-between">
          <Wordmark onDark />
          <Link
            href="/"
            className="inline-flex min-h-11 items-center px-2 text-xs font-semibold text-white hover:text-gold"
          >
            Back to store
          </Link>
        </div>
      </header>

      <div className="flex flex-1 items-center justify-center px-3 py-10">
        <section className="w-full max-w-sm rounded-card border border-gold/20 bg-surface p-5 md:p-6">
          <span className="grid size-11 place-items-center rounded-full border border-gold/50 bg-primary-soft text-gold-dark">
            <LockKeyhole aria-hidden="true" className="size-5" />
          </span>
          <h1 className="mt-4 text-2xl font-bold text-ink">Admin sign in</h1>
          <p className="mt-1 text-sm leading-5 text-muted">
            Restricted access for GM Garments staff. All sign-in attempts are logged.
          </p>
          <div className="mt-6">
            <AdminLoginForm />
          </div>
          <p className="mt-6 border-t border-line pt-4 text-center text-xs text-muted">
            Customer account?{" "}
            <Link href="/login" className="font-semibold text-ink underline underline-offset-2">
              Use customer login
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
