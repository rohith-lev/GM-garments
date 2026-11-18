import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="container-page py-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading page</span>
      <Skeleton variant="banner" />
      <div className="mt-6 grid gap-4 md:grid-cols-[280px_1fr]">
        <Skeleton className="h-64" />
        <div className="space-y-4">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton variant="product-grid" />
        </div>
      </div>
    </main>
  );
}
