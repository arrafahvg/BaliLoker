"use client";

import type { ReactNode } from "react";
import { useState, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { Menu as MenuIcon } from "lucide-react";
import AdminSidebar from "@/components/admin/admin-sidebar";

const COLLAPSED_KEY = "bk-sidebar-collapsed";

/**
 * Client-side admin shell with a collapsible sidebar navigation (spec §28).
 * Wrapped by server-side AdminDashboardGuard for auth.
 *
 * Desktop: the sidebar expands to a full grouped menu or collapses to an
 * icons-only rail (persisted in localStorage). Mobile: it is an off-canvas
 * drawer controlled by a hamburger + overlay.
 */
export default function AdminDashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Restore the persisted desktop collapse preference after first paint.
  useEffect(() => {
    try {
      if (typeof window !== "undefined" && window.localStorage.getItem(COLLAPSED_KEY) === "1") {
        setCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  // Freeze body scroll while the mobile drawer is open.
  useEffect(() => {
    const root = document.documentElement;
    if (mobileOpen) root.classList.add("overflow-hidden");
    else root.classList.remove("overflow-hidden");
    return () => root.classList.remove("overflow-hidden");
  }, [mobileOpen]);

  // Close the mobile drawer whenever the route changes (nav link click).
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const openMobile = useCallback(() => setMobileOpen(true), []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((c) => {
      const next = !c;
      try {
        window.localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile sidebar overlay */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/50 lg:hidden transition-opacity",
          mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        onClick={closeMobile}
        aria-hidden="true"
      />

      {/* Sidebar */}
      <AdminSidebar
        onMobileOpen={openMobile}
        mobileOpen={mobileOpen}
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
        onMobileClose={closeMobile}
      />

      {/* Main content: reserve space for the sidebar (expanded vs rail). */}
            {/* Mobile sticky top bar — always-visible nav trigger (fix: off-canvas sidebar had no way to open on mobile). */}
      <header className="lg:hidden sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-card px-3">
        <button
          type="button"
          onClick={openMobile}
          className="-ml-1 p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary"
          aria-label="Open navigation menu"
        >
          <MenuIcon className="h-5 w-5" aria-hidden="true" />
        </button>
        <Link href="/admin" className="font-heading text-base font-bold text-foreground min-w-0 truncate">
          <span className="text-primary">Bali</span>Kerja <span className="text-sm font-normal text-muted-foreground">Admin</span>
        </Link>
      </header>

      <main className={cn("min-h-screen transition-[padding] duration-200", collapsed ? "lg:pl-16" : "lg:pl-64")}>
        <div className="container-page py-6 lg:py-8">{children}</div>
      </main>
    </div>
  );
}