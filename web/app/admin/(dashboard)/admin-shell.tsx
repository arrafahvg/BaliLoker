"use client";

import type { ReactNode } from "react";
import { useState, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Menu } from "lucide-react";
import AdminSidebar from "@/components/admin/admin-sidebar";

/**
 * Client-side admin shell with sidebar navigation (spec §28).
 * Wrapped by server-side AdminDashboardGuard for auth.
 * Admin is a completely separate layout from the main site — no shared header/footer.
 */
export default function AdminDashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    if (sidebarOpen) {
      document.documentElement.classList.add("sidebar-open");
    } else {
      document.documentElement.classList.remove("sidebar-open");
    }
    return () => document.documentElement.classList.remove("sidebar-open");
  }, [sidebarOpen]);

  const closeSidebar = useCallback(() => setSidebarOpen(false), []);
  const openSidebar = useCallback(() => setSidebarOpen(true), []);

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile sidebar overlay */}
      <div
        className={cn(
          "fixed inset-0 z-30 bg-black/50 lg:hidden transition-opacity",
            sidebarOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        )}
        onClick={closeSidebar}
        aria-hidden="true"
      />

      {/* Sidebar */}
      <AdminSidebar onMobileOpen={openSidebar} />

      {/* Main content */}
      <main className="lg:pl-64 min-h-screen">
        {/* Page content */}
        <div className="container-page py-6 lg:py-8">{children}</div>
      </main>
    </div>
  );
}