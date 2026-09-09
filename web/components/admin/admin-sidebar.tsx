"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Briefcase,
  Building2,
  CreditCard,
  RotateCcw,
  BarChart3,
  Megaphone,
  Bell,
  Users,
  Settings,
  FileText,
  ChevronRight,
  ArrowLeft,
  LogOut,
  Menu,
} from "lucide-react";
import { useActionState } from "react";
import { logout } from "@/app/admin/(dashboard)/actions";
import ModerationBadge from "./moderation-badge";

const navigation = [
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
  {
    name: "Jobs",
    icon: Briefcase,
    children: [
      { name: "All Jobs", href: "/admin/jobs" },
      { name: "New Job", href: "/admin/jobs/new" },
      { name: "Moderation", href: "/admin/moderation" },
      { name: "Packages", href: "/admin/packages" },
      { name: "Categories", href: "/admin/categories" },
      { name: "Locations", href: "/admin/locations" },
    ],
  },
  { name: "Companies", href: "/admin/companies", icon: Building2 },
  { name: "Payments", href: "/admin/payments", icon: CreditCard },
  { name: "Refunds", href: "/admin/refunds", icon: RotateCcw },
  { name: "Reports", href: "/admin/reports", icon: FileText },
  { name: "Analytics", href: "/admin/analytics", icon: BarChart3 },
  {
    name: "CMS",
    icon: Megaphone,
    children: [
      { name: "Pages", href: "/admin/cms/pages" },
      { name: "Banners", href: "/admin/cms/banners" },
      { name: "Announcements", href: "/admin/cms/announcements" },
      { name: "Translations", href: "/admin/cms/translations" },
      { name: "Settings", href: "/admin/cms/settings" },
    ],
  },
  { name: "Notifications", href: "/admin/notifications", icon: Bell },
  { name: "Admin Users", href: "/admin/admins", icon: Users },
  { name: "Settings", href: "/admin/settings", icon: Settings },
  { name: "Audit Logs", href: "/admin/audit-logs", icon: FileText },
];

interface AdminSidebarProps {
  onMobileOpen?: () => void;
}

export default function AdminSidebar({ onMobileOpen }: AdminSidebarProps) {
  const pathname = usePathname();
  const [, formAction] = useActionState(logout, undefined);

  const handleLogout = () => {
    if (confirm("Are you sure you want to log out? You will be redirected to the main website.")) {
      formAction();
    }
  };

  return (
    <aside className="fixed inset-y-0 left-0 z-40 w-64 transform bg-card border-r border-border transition-transform duration-200 lg:translate-x-0" aria-label="Admin navigation">
      <div className="flex h-full flex-col">
        <div className="flex h-14 items-center gap-3 border-b border-border px-4">
          <button
            type="button"
            className="p-2 rounded-lg hover:bg-secondary lg:hidden"
            aria-label="Open sidebar"
            onClick={onMobileOpen}
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/admin" className="font-heading text-lg font-bold text-foreground">
            <span className="text-primary">Bali</span>Kerja
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1" role="navigation" aria-label="Main admin navigation">
        {navigation.map((item) => {
            const isActive = item.href && pathname === item.href;
            const isChildActive = item.children?.some((child) => pathname === child.href);
            const isParentActive = isActive || isChildActive;

            if (item.children) {
              return (
                <details key={item.name} className="group" open={isParentActive}>
                  <summary className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer select-none",
                    isParentActive
                      ? "text-primary bg-primary/10"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                  )}>
                    <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span className="flex-1 truncate">{item.name}</span>
                    <ChevronRight className={cn("h-4 w-4 shrink-0 transition-transform", isParentActive && "rotate-90")} aria-hidden="true" />
                  </summary>
                  <ul className="mt-1 ml-9 space-y-1 border-l border-border/50 pl-3">
                    {item.children.map((child) => (
                      <li key={child.name}>
                        <Link
                          href={child.href}
                          className={cn(
                            "flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition-colors",
                            pathname === child.href
                              ? "text-primary bg-primary/10 font-medium"
                              : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                          )}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current opacity-50" aria-hidden="true" />
                          {child.name}
                          {child.href === "/admin/moderation" && <ModerationBadge />}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              );
            }

            return (
              <Link
                key={item.name}
                href={item.href!}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "text-primary bg-primary/10"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                )}
                aria-current={isActive ? "page" : undefined}
              >
                <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {item.name}
                {item.name === "Dashboard" && <ModerationBadge />}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3 space-y-2">
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
            Back to Website
          </a>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          >
            <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
            Log Out
          </button>
          <p className="text-xs text-center text-muted-foreground pt-1">
            BaliKerja Admin v1.0
          </p>
        </div>
      </div>
    </aside>
  );
}
