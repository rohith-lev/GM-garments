import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/session";
import { CustomersClientManager } from "@/components/admin/customers-client-manager";

export const metadata: Metadata = {
  title: "Customers Directory",
};

export const dynamic = "force-dynamic";

export default async function AdminCustomersPage() {
  await requireAdmin("customers.view");

  return (
    <div className="space-y-4">
      <CustomersClientManager />
    </div>
  );
}

