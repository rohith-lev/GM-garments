import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/auth/session";
import { BulkImportClient } from "@/components/admin/bulk-import-client";

export const metadata: Metadata = {
  title: "Bulk Product Import",
};

export const dynamic = "force-dynamic";

export default async function BulkImportPage() {
  await requireAdminPage("imports.manage");
  return <BulkImportClient />;
}
