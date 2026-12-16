import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { hasPermission } from "@/lib/auth/permissions";
import { getSmsOtpEnabled } from "@/lib/auth/otp-settings";
import { requireAdminPage } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { SectionsClientManager } from "@/components/admin/sections-client-manager";

export const metadata: Metadata = {
  title: "Sections, Counters & POS Staff",
};

export const dynamic = "force-dynamic";

export default async function AdminSectionsPage() {
  const session = await requireAdminPage("sections.manage");
  const canManageStaff = hasPermission(session.user.role, "roles.manage");

  const [sections, terminals, actor, staff, smsOtpEnabled] = await Promise.all([
    prisma.storeSection.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: { select: { terminals: true, variants: true, orders: true } },
      },
    }),
    prisma.storeTerminal.findMany({
      orderBy: { name: "asc" },
      include: {
        defaultSection: { select: { id: true, name: true, code: true } },
        _count: { select: { orders: true } },
      },
    }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { overridePinHash: true },
    }),
    canManageStaff
      ? prisma.user.findMany({
          where: { role: { in: ["STAFF", "MANAGER", "OWNER"] } },
          orderBy: [{ role: "desc" }, { createdAt: "asc" }],
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            role: true,
            isActive: true,
            overridePinHash: true,
            createdAt: true,
            _count: { select: { billedOrders: true } },
          },
        })
      : Promise.resolve([]),
    canManageStaff ? getSmsOtpEnabled() : Promise.resolve(true),
  ]);

  const resolvedPosUrl =
    process.env.NEXT_PUBLIC_POS_URL?.trim() ||
    env.POS_ORIGIN?.split(",")[0]?.trim() ||
    (process.env.NODE_ENV === "production" ? "https://pos.gmgarments.com" : "http://localhost:3001");

  return (
    <SectionsClientManager
      initialSections={sections}
      initialTerminals={terminals}
      hasOverridePin={Boolean(actor?.overridePinHash)}
      canManageStaff={canManageStaff}
      initialSmsOtpEnabled={smsOtpEnabled}
      fast2SmsConfigured={Boolean(env.FAST2SMS_API_KEY?.trim())}
      currentUserId={session.user.id}
      posUrl={resolvedPosUrl}
      initialStaff={staff.map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
        phone: s.phone,
        role: s.role,
        isActive: s.isActive,
        hasOverridePin: Boolean(s.overridePinHash),
        billedOrdersCount: s._count.billedOrders,
        createdAt: s.createdAt.toISOString(),
      }))}
    />
  );
}
