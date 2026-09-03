"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Menu, LogOut, User, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useActionState } from "react";
import { logout } from "./actions";
import AdminSidebar from "@/components/admin/admin-sidebar";

/**
 * Client-side admin shell with sidebar navigation (spec §28).
 * Wrapped by server-side AdminDashboardGuard for auth.
 */
export default function AdminDashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [, formAction] = useActionState(logout, undefined);

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile sidebar overlay */}
      <div
        className={cn(
          "fixed inset-0 z-30 bg-black/50 lg:hidden transition-opacity",
          document.documentElement.classList.contains("sidebar-open")
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        )}
        onClick={() => document.documentElement.classList.remove("sidebar-open")}
        aria-hidden="true"
      />

      {/* Sidebar */}
      <AdminSidebar />

      {/* Main content */}
      <main className="lg:pl-64 min-h-screen">
        {/* Mobile header with menu button */}
        <header className="lg:hidden sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-border bg-background/95 backdrop-blur px-4">
          <button
            className="p-2 rounded-lg hover:bg-secondary"
            aria-label="Open sidebar"
            onClick={() => document.documentElement.classList.add("sidebar-open")}
          >
            <Menu className="h-6 w-6" />
          </button>
          <Link href="/admin" className="flex-1 font-heading text-lg font-bold text-foreground">
            <span className="text-primary">Bali</span>Kerja
          </Link>
        </header>

        {/* Top bar with user info and back to website */}
        <div className="sticky top-0 z-10 flex h-14 items-center gap-4 border-b border-border bg-background/95 backdrop-blur px-6">
          <div className="flex-1" />
          <div className="flex items-center gap-3">
            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Back to Website</span>
            </Link>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <User className="h-4 w-4" aria-hidden="true" />
              <span>Admin</span>
            </div>
            <form action={formAction}>
              <button
                type="submit"
                className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Keluar
              </button>
            </form>
          </div>
        </div>

        {/* Page content */}
        <div className="container-page py-6 lg:py-8">{children}</div>
      </main>
    </div>
  );
}