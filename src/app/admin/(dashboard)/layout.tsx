import type { Metadata } from "next";

import { AdminShell } from "@/components/admin/admin-shell";
import { ClientRedirect } from "@/components/auth/client-redirect";
import { getAdminSession } from "@/lib/auth/session";
import { isDesignSystemEnabled } from "@/lib/env";

export const metadata: Metadata = {
  title: {
    default: "Dashboard",
    template: "%s | GM Garments Admin",
  },
  robots: { index: false, follow: false },
};

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session || session.user.role === "CUSTOMER") {
    return <ClientRedirect to="/admin/login" />;
  }

  return (
    <AdminShell
      user={{
        name: session.user.name,
        email: session.user.email,
        role: session.user.role,
      }}
      designSystemEnabled={isDesignSystemEnabled}
    >
      {children}
    </AdminShell>
  );
}
