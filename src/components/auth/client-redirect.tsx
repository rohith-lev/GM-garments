"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

export function ClientRedirect({ to }: { to: string }) {
  const router = useRouter();

  React.useEffect(() => {
    router.replace(to);
  }, [router, to]);

  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-page px-4">
      <p className="text-sm text-muted">Already signed in. Redirecting...</p>
    </main>
  );
}

