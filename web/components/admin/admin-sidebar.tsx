"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Briefcase,
  Building2,
  Calendar,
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
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useActionState } from "react";
import { logout } from "@/app/admin/(dashboard)/actions";
import ModerationBadge from "./moderation-badge";

/* ---------------------------------------------------------------------------
 * Navigation model — grouped sections. Submenu groups expand/collapse; the
 * whole rail can collapse to icons-only on desktop (see "collapsed").
 * ------------------------------------------------------------------------- */

interface NavLink {
  name: string;
  href: string;
  /** A live pending-review counter badge (Moderation). */
  badge?: boolean;
}

type IconType = LucideIcon;

interface NavItemDef {
  name: string;
  icon: IconType;
  href?: string;
  badge?: boolean;
  children?: NavLink[];
}
interface NavSectionDef {
  label: string;
  items: NavItemDef[];
}

const sections: NavSectionDef[] = [
  {
    label: "Overview",
    items: [{ name: "Dashboard", href: "/admin", icon: LayoutDashboard, badge: true }],
  },
  {
    label: "Listings",
    items: [
      {
        name: "Jobs",
        icon: Briefcase,
        children: [
          { name: "All Jobs", href: "/admin/jobs" },
          { name: "New Job", href: "/admin/jobs/new" },
          { name: "Moderation", href: "/admin/moderation", badge: true },
          { name: "Packages", href: "/admin/packages" },
          { name: "Categories", href: "/admin/categories" },
          { name: "Locations", href: "/admin/locations" },
        ],
      },
      { name: "Companies", href: "/admin/companies", icon: Building2 },
      { name: "Events", href: "/admin/events", icon: Calendar },
    ],
  },
  {
    label: "Finance",
    items: [
      { name: "Payments", href: "/admin/payments", icon: CreditCard },
      { name: "Refunds", href: "/admin/refunds", icon: RotateCcw },
      { name: "Reports", href: "/admin/reports", icon: FileText },
    ],
  },
  {
    label: "Insights",
    items: [{ name: "Analytics", href: "/admin/analytics", icon: BarChart3 }],
  },
  {
    label: "Content",
    items: [
      {
        name: "CMS",
        icon: Megaphone,
        children: [
          { name: "Articles", href: "/admin/articles" },
          { name: "Legal Pages", href: "/admin/cms/legal" },
          { name: "Email Templates", href: "/admin/cms/email-templates" },
          { name: "Pages", href: "/admin/cms/pages" },
          { name: "Banners", href: "/admin/cms/banners" },
          { name: "Announcements", href: "/admin/cms/announcements" },
          { name: "Testimonials", href: "/admin/cms/testimonials" },
          { name: "Translations", href: "/admin/cms/translations" },
          { name: "Settings", href: "/admin/settings" },
        ],
      },
    ],
  },
  {
    label: "Operations",
    items: [
      { name: "Notifications", href: "/admin/notifications", icon: Bell },
      { name: "Admin Users", href: "/admin/admins", icon: Users },
    ],
  },
  {
    label: "System",
    items: [
      { name: "Settings", href: "/admin/settings", icon: Settings },
      { name: "Audit Logs", href: "/admin/audit-logs", icon: FileText },
    ],
  },
];

interface AdminSidebarProps {
  /** Close the mobile drawer (mobile header close button). */
  onMobileClose?: () => void;
  /** Whether the mobile drawer is currently open (slides the rail in). */
  mobileOpen?: boolean;
  /** Desktop rail (icons-only) collapse state. */
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}
export default function AdminSidebar({
  onMobileClose,
  mobileOpen = false,
  collapsed = false,
  onToggleCollapsed,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const [, formAction] = useActionState(logout, undefined);

  const handleLogout = () => {
    if (confirm("Are you sure you want to log out? You will be redirected to the main website.")) {
      formAction();
    }
  };

  const isChildActive = (children?: NavLink[]) =>
    children?.some((child) => pathname === child.href) ?? false;

  const isLinkActive = (item: NavItemDef) =>
    (item.href !== undefined && pathname === item.href) || isChildActive(item.children);

  const linkClasses = (active: boolean) =>
    cn(
      "flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
      active ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground hover:bg-secondary"
    );

  const iconClasses = (active: boolean) =>
    cn(
      "flex h-10 w-10 items-center justify-center rounded-lg transition-colors",
      active ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground hover:bg-secondary"
    );

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-50 transform bg-card border-r border-border transition-transform duration-200",
        // Mobile: off-canvas drawer; slides in with the overlay when open.
        mobileOpen ? "translate-x-0" : "-translate-x-full",
        "lg:translate-x-0",
        collapsed ? "lg:w-16" : "lg:w-64"
      )}
      aria-label="Admin navigation"
    >
      <div className="flex h-full flex-col">
{/* Header */}
        <div className="flex h-14 shrink-0 items-center gap-1 border-b border-border px-2">
          <button
            type="button"
            className="p-2 rounded-lg hover:bg-secondary lg:hidden"
            aria-label="Close sidebar"
            onClick={onMobileClose}
          >
            <X className="h-5 w-5" />
          </button>
          {!collapsed && (
            <Link href="/admin" className="font-heading text-lg font-bold text-foreground min-w-0 truncate">
              <span className="text-primary">Bali</span>Kerja
            </Link>
          )}
          {collapsed && (
            <Link
              href="/admin"
              className="hidden lg:inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-primary hover:bg-secondary"
              aria-label="BaliKerja admin dashboard"
            >
              <span className="font-heading text-sm font-bold">B</span>
            </Link>
          )}
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="ml-auto hidden lg:inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-pressed={collapsed}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4.5 w-4.5" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="h-4.5 w-4.5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Navigation */}
        <nav
          className="flex-1 overflow-y-auto overflow-x-hidden p-2"
          role="navigation"
          aria-label="Main admin navigation"
        >
{sections.map((section) =>
          collapsed ? (
            <div key={section.label} className="space-y-0.5 py-0.5">
              {section.items.map((item) => {
                const active = isLinkActive(item);
                return item.children ? (
                  <div key={item.name} className="group/rail relative">
                    <button
                      type="button"
                      className={iconClasses(active)}
                      title={item.name}
                      aria-label={item.name}
                      aria-haspopup="menu"
                    >
                      <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    </button>
                    <div className="invisible absolute left-full top-0 z-50 ml-2 w-52 rounded-lg border border-border bg-card opacity-0 shadow-lg transition-opacity group-hover/rail:visible group-hover/rail:opacity-100">
                      <p className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {item.name}
                      </p>
                      <ul className="pb-1">
                        {item.children.map((child) => (
                          <li key={child.name}>
                            <Link
                              href={child.href}
                              className={cn(
                                "flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors",
                                pathname === child.href
                                  ? "text-primary bg-primary/10 font-medium"
                                  : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                              )}
                            >
                              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-50" aria-hidden="true" />
                              <span className="truncate">{child.name}</span>
                              {child.badge && <ModerationBadge />}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ) : (
                  <div key={item.name} className="relative">
                    <Link
                      href={item.href!}
                      title={item.name}
                      className={iconClasses(active)}
                      aria-current={active ? "page" : undefined}
                    >
                      <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                      {item.href === "/admin" && <ModerationBadge />}
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <div key={section.label}>
              <p className="px-2 pb-0.5 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {section.label}
              </p>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const active = isLinkActive(item);
                  if (item.children) {
                    return (
                      <details key={item.name} className="group" open={active}>
                        <summary className={linkClasses(active)}>
                          <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                          <span className="flex-1 truncate">{item.name}</span>
                          <ChevronRight className={cn("h-4 w-4 shrink-0 transition-transform", active && "rotate-90")} aria-hidden="true" />
                        </summary>
                        <ul className="ml-7 mt-0.5 space-y-0.5 border-l border-border/50 pl-2.5">
                          {item.children.map((child) => (
                            <li key={child.name}>
                              <Link
                                href={child.href}
                                className={cn(
                                  "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors",
                                  pathname === child.href
                                    ? "text-primary bg-primary/10 font-medium"
                                    : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                                )}
                              >
                                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current opacity-50" aria-hidden="true" />
                                <span className="truncate">{child.name}</span>
                                {child.badge && <ModerationBadge />}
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
                      className={linkClasses(active)}
                      aria-current={active ? "page" : undefined}
                    >
                      <item.icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span className="flex-1 truncate">{item.name}</span>
                      {item.href === "/admin" && <ModerationBadge />}
                    </Link>
                  );
                })}
              </div>
            </div>
          )
        )}
</nav>

        {/* Footer */}
        <div className="shrink-0 space-y-1.5 border-t border-border p-2">
          {collapsed ? null : (
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            >
              <ArrowLeft className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span className="flex-1 truncate">Back to Website</span>
            </a>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className={cn(
              "flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
              "text-muted-foreground hover:text-foreground hover:bg-secondary",
              collapsed ? "w-full justify-center" : "w-full"
            )}
          >
            <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" />
            {!collapsed && <span className="flex-1 truncate">Log Out</span>}
          </button>
          {!collapsed && (
            <p className="pt-0.5 text-center text-[10px] text-muted-foreground">BaliKerja Admin v1.0</p>
          )}
        </div>
      </div>
    </aside>
  );
}
