import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DesignSystemShowcase } from "@/components/design-system/showcase";
import { isDesignSystemEnabled } from "@/lib/env";

export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
};

export default function DesignSystemPage() {
  if (!isDesignSystemEnabled) notFound();
  return <DesignSystemShowcase />;
}
