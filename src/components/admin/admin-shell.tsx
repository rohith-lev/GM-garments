"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import {
  ChevronLeft,
  ChevronRight,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  ShoppingBag,
  Store,
  Tag,
  X,
  ExternalLink,
  CircleDot,
  Truck,
  Boxes,
  Users,
  MessageSquare,
  Layers,
  BarChart3,
} from "lucide-react";

import { AdminOrderAlert } from "@/components/admin/admin-order-alert";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { hasPermission, type Permission } from "@/lib/auth/permissions";
import { cn } from "@/lib/utils/cn";
import type { Role } from "@prisma/client";

type AdminUser = {
  name: string | null;
  email: string | null;
  role: Role;
};

type NavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
};

const baseNav: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, permission: "dashboard.view" },
  { href: "/admin/orders", label: "Orders", icon: Truck, permission: "orders.view" },
  { href: "/admin/customers", label: "Customers", icon: Users, permission: "customers.view" },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes, permission: "inventory.manage" },
  { href: "/admin/products", label: "Products", icon: ShoppingBag, permission: "products.manage" },
  { href: "/admin/categories", label: "Categories", icon: FolderTree, permission: "catalog.manage" },
  { href: "/admin/banners", label: "Hero Banners", icon: ImageIcon, permission: "catalog.manage" },
  { href: "/admin/category-circles", label: "Category Circles", icon: CircleDot, permission: "catalog.manage" },
  { href: "/admin/offers", label: "Offers & Combos", icon: Tag, permission: "offers.manage" },
  { href: "/admin/campaigns", label: "SMS Campaigns", icon: MessageSquare, permission: "offers.manage" },
  { href: "/admin/sections", label: "Sections & Counters", icon: Layers, permission: "sections.manage" },
  { href: "/admin/reports", label: "Sales & GST Reports", icon: BarChart3, permission: "payments.view" },
  { href: "/", label: "View Storefront", icon: Store },
];

export function AdminShell({
  user,
  designSystemEnabled,
  children,
}: {
  user: AdminUser;
  designSystemEnabled: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  const nav = React.useMemo(
    () => [
      ...baseNav.filter((item) => !item.permission || hasPermission(user.role, item.permission)),
      ...(designSystemEnabled
        ? [{ href: "/design-system", label: "Design system", icon: Palette }]
        : []),
    ],
    [designSystemEnabled, user.role],
  );

  async function signOut() {
    setSigningOut(true);
    try {
      const response = await fetch("/api/admin/auth/logout", { method: "POST" });
      if (!response.ok) throw new Error("Sign out failed");
      router.push("/admin/login");
      router.refresh();
    } catch {
      toast({ title: "Could not sign out", variant: "error" });
      setSigningOut(false);
    }
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-[#101116]">
      <div className={cn("flex h-16 items-center border-b border-white/10 px-4 bg-[#0D0E12]", collapsed && "justify-center px-2")}>
        <Link href="/admin" className="flex min-h-11 items-center gap-3" aria-label="Admin dashboard">
          <Image
            src="/brand/gm-logo-transparent.png"
            alt="GM Garments"
            width={40}
            height={40}
            className="size-9 rounded-md object-contain shrink-0"
          />
          {!collapsed ? (
            <div className="flex flex-col">
              <span className="text-sm font-black tracking-wider text-white uppercase font-serif leading-tight">
                GM GARMENTS
              </span>
              <span className="text-[9px] font-bold text-gold tracking-widest uppercase">
                Store Admin
              </span>
            </div>
          ) : null}
        </Link>
      </div>

      <nav aria-label="Admin" className="flex-1 space-y-1.5 p-3">
        {nav.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/admin"
              ? pathname === "/admin"
              : href === "/"
                ? false
                : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              title={collapsed ? label : undefined}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-10 items-center gap-3 rounded-lg px-3 text-xs font-semibold transition-all",
                active
                  ? "bg-white/10 text-gold font-bold border-l-2 border-gold shadow-xs"
                  : "text-white/70 hover:bg-white/5 hover:text-white",
                collapsed && "justify-center px-2",
              )}
            >
              <Icon aria-hidden="true" className={cn("size-4 shrink-0", active ? "text-gold" : "text-white/60")} />
              {!collapsed ? <span>{label}</span> : null}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3 bg-[#0D0E12]">
        {!collapsed ? (
          <div className="mb-2 rounded-lg bg-white/5 px-3 py-2 border border-white/5">
            <p className="truncate text-xs font-bold text-white">
              {user.name || user.email || "Admin"}
            </p>
            <span className="inline-block mt-0.5 rounded bg-gold/20 px-1.5 py-0.2 text-[9px] font-black uppercase tracking-wider text-gold">
              {user.role}
            </span>
          </div>
        ) : null}
        <button
          type="button"
          onClick={signOut}
          disabled={signingOut}
          className={cn(
            "flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/10 hover:text-rose-200 disabled:opacity-50",
            collapsed && "justify-center px-2",
          )}
          title={collapsed ? "Sign out" : undefined}
        >
          <LogOut aria-hidden="true" className="size-3.5 shrink-0" />
          {!collapsed ? <span>{signingOut ? "Signing out..." : "Sign out"}</span> : null}
        </button>
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          className={cn(
            "mt-1 hidden min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-xs font-medium text-white/50 transition-colors hover:bg-white/5 hover:text-white lg:flex",
            collapsed && "justify-center px-2",
          )}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight aria-hidden="true" className="size-3.5" />
          ) : (
            <>
              <ChevronLeft aria-hidden="true" className="size-3.5" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8F7F3]">
      <aside
        className={cn(
          "on-dark fixed inset-y-0 left-0 z-40 hidden border-r border-white/10 bg-[#101116] transition-[width] duration-200 lg:block shadow-md",
          collapsed ? "w-16" : "w-64",
        )}
      >
        {sidebar}
      </aside>

      <div className={cn("transition-[padding] duration-200", collapsed ? "lg:pl-16" : "lg:pl-64")}>
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#101116] shadow-sm">
          <div className="flex min-h-14 items-center justify-between gap-3 px-4 md:px-6">
            <div className="flex items-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                className="lg:hidden text-white hover:bg-white/10"
                aria-label="Open admin navigation"
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen(true)}
              >
                <Menu aria-hidden="true" className="size-5" />
              </Button>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-white/60">GM Garments</span>
                <span className="text-white/20 text-xs">/</span>
                <span className="text-xs font-bold text-white tracking-wide">
                  Store Administration
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <AdminOrderAlert />
              <Link
                href="/"
                target="_blank"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-xs font-bold text-gold hover:bg-gold hover:text-charcoal transition-all shadow-xs"
              >
                <Store className="size-3.5" />
                <span>View Storefront</span>
                <ExternalLink className="size-3 opacity-70" />
              </Link>
              <span className="rounded-full border border-gold/40 bg-gold/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-gold">
                {user.role}
              </span>
              <button
                type="button"
                onClick={signOut}
                disabled={signingOut}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-white/80 hover:bg-white/10 hover:text-white transition-colors disabled:opacity-50"
              >
                <LogOut className="size-3.5" />
                <span className="hidden sm:inline">{signingOut ? "Signing out..." : "Sign out"}</span>
              </button>
            </div>
          </div>
        </header>

        <main id="main-content" className="p-4 md:p-6 min-h-[calc(100vh-3.5rem)] bg-[#F8F7F3]">
          {children}
        </main>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close admin navigation"
            className="absolute inset-0 bg-ink/50"
            onClick={() => setMobileOpen(false)}
          />
          <div className="on-dark absolute inset-y-0 left-0 w-[min(85vw,320px)] bg-ink shadow-overlay">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close admin navigation"
              className="absolute right-2 top-2 z-10 grid size-11 place-items-center rounded-control text-white/70 hover:bg-white/10 hover:text-white"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
            <div className="h-full" onClick={() => setMobileOpen(false)}>
              {sidebar}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
