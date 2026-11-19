"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";
import type { Role } from "@prisma/client";

type AdminUser = {
  name: string | null;
  email: string | null;
  role: Role;
};

const baseNav = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/products", label: "Products", icon: ShoppingBag },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/banners", label: "Hero Banners", icon: ImageIcon },
  { href: "/admin/offers", label: "Offers & Combos", icon: Tag },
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
      ...baseNav,
      ...(designSystemEnabled
        ? [{ href: "/design-system", label: "Design system", icon: Palette }]
        : []),
    ],
    [designSystemEnabled],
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
    <div className="flex h-full flex-col">
      <div className={cn("flex h-16 items-center border-b border-white/10 px-4", collapsed && "justify-center px-2")}>
        <Link href="/admin" className="flex min-h-11 items-center gap-2.5" aria-label="Admin dashboard">
          <span className="grid size-8 shrink-0 place-items-center rounded-control border border-gold text-xs font-bold text-white">
            GM
          </span>
          {!collapsed ? (
            <span>
              <span className="block text-sm font-semibold text-white">GM Garments</span>
              <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[0.16em] text-primary">
                Store admin
              </span>
            </span>
          ) : null}
        </Link>
      </div>

      <nav aria-label="Admin" className="flex-1 space-y-1 p-2">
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
                "relative flex min-h-11 items-center gap-3 rounded-control px-3 text-sm font-medium transition-colors",
                active ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/5 hover:text-white",
                collapsed && "justify-center px-2",
              )}
            >
              {active ? (
                <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-gold" aria-hidden="true" />
              ) : null}
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              {!collapsed ? <span>{label}</span> : null}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-2">
        {!collapsed ? (
          <div className="mb-2 rounded-control bg-white/5 px-3 py-2.5">
            <p className="truncate text-xs font-semibold text-white">
              {user.name || user.email || "Admin"}
            </p>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
              {user.role.toLowerCase()}
            </p>
          </div>
        ) : null}
        <button
          type="button"
          onClick={signOut}
          disabled={signingOut}
          className={cn(
            "flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-sm font-medium text-white/70 transition-colors hover:bg-white/5 hover:text-white disabled:opacity-50",
            collapsed && "justify-center px-2",
          )}
          title={collapsed ? "Sign out" : undefined}
        >
          <LogOut aria-hidden="true" className="size-4 shrink-0" />
          {!collapsed ? <span>{signingOut ? "Signing out..." : "Sign out"}</span> : null}
        </button>
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          className={cn(
            "mt-1 hidden min-h-11 w-full items-center gap-3 rounded-control px-3 text-sm font-medium text-white/60 transition-colors hover:bg-white/5 hover:text-white lg:flex",
            collapsed && "justify-center px-2",
          )}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight aria-hidden="true" className="size-4" />
          ) : (
            <>
              <ChevronLeft aria-hidden="true" className="size-4" />
              <span>Collapse sidebar</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-page">
      <aside
        className={cn(
          "on-dark fixed inset-y-0 left-0 z-40 hidden border-r border-white/10 bg-ink transition-[width] duration-200 lg:block",
          collapsed ? "w-16" : "w-64",
        )}
      >
        {sidebar}
      </aside>

      <div className={cn("transition-[padding] duration-200", collapsed ? "lg:pl-16" : "lg:pl-64")}>
        <header className="sticky top-0 z-30 border-b border-line bg-surface">
          <div className="flex min-h-14 items-center justify-between gap-3 px-3 md:px-5">
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                className="lg:hidden"
                aria-label="Open admin navigation"
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen(true)}
              >
                <Menu aria-hidden="true" className="size-5" />
              </Button>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                  GM Garments
                </p>
                <p className="text-sm font-semibold text-ink">Store administration</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden rounded-full border border-line bg-page px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted sm:inline">
                {user.role}
              </span>
              <Button
                variant="outline"
                size="sm"
                loading={signingOut}
                onClick={signOut}
                aria-label="Sign out"
              >
                <LogOut aria-hidden="true" className="size-4" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </div>
          </div>
        </header>

        <main id="main-content" className="p-3 md:p-5">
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
