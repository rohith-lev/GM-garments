import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-page px-3">
      <div className="w-full max-w-md rounded-card border border-line bg-surface p-6 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-page text-muted">
          <SearchX aria-hidden="true" className="size-7" />
        </span>
        <p className="mt-4 font-mono text-xs font-semibold text-gold-dark">404</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">Page not found</h1>
        <p className="mt-1 text-sm leading-6 text-muted">
          The page may have moved, or the link may be incomplete.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-ink bg-ink px-5 text-sm font-semibold text-white hover:bg-ink/90"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to GM Garments
        </Link>
      </div>
    </main>
  );
}
