"use client";

import * as React from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-page px-3">
      <div className="w-full max-w-md rounded-card border border-line bg-surface p-6 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-danger/10 text-danger">
          <TriangleAlert aria-hidden="true" className="size-7" />
        </span>
        <p className="mt-4 font-mono text-xs font-semibold text-gold-dark">500</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">Something went wrong</h1>
        <p className="mt-1 text-sm leading-6 text-muted">
          The issue has been logged. Please retry, or come back in a moment.
        </p>
        {error.digest ? (
          <p className="mt-2 font-mono text-[10px] text-muted">Reference: {error.digest}</p>
        ) : null}
        <Button onClick={reset} className="mt-5">
          <RefreshCw aria-hidden="true" className="size-4" />
          Try again
        </Button>
      </div>
    </main>
  );
}
