"use client";

import { usePathname } from "next/navigation";
import { LanguageProvider } from "@/lib/i18n/context";
import type { Lang } from "@/types";
import type { Dict } from "@/lib/i18n/translations";
import Header from "./layout/header";
import Footer from "./layout/footer";
import BottomNav from "./layout/bottom-nav";
import RouteLoadingOverlay from "./layout/route-loading-overlay";
import FloatingInstagramCTA from "./layout/floating-instagram-cta";

/**
 * Detects whether the current route is part of the admin section.
 * Admin pages render without the main site chrome (header/footer/bottom-nav).
 *
 * EXCEPTION — the moderation preview (`/admin/jobs/<id>/preview`): it renders
 * the PUBLIC job page so the moderator sees exactly what a seeker will see,
 * header, footer and all. It is still an admin-only route (guarded by its own
 * server-side check), it just borrows the public layout.
 */
function isAdminRoute(pathname: string): boolean {
  if (/^\/admin\/jobs\/[^/]+\/preview\/?$/.test(pathname)) return false;
  return pathname.startsWith("/admin");
}

export type SiteSettings = Record<string, unknown>;

/**
 * Main site wrapper with header, footer, and bottom navigation.
 * Admin routes use their own layout (sidebar-only) and skip the main site chrome.
 */
export default function Providers({
  children,
  initialLang,
  translationOverrides,
  settings,
}: {
  children: React.ReactNode;
  initialLang?: Lang;
  /** Admin-edited translations from the DB (public_content), passed to t(). */
  translationOverrides?: Partial<Record<Lang, Dict>>;
  /** CMS/system settings (contact info, etc.) rendered in the footer (§54/§81). */
  settings?: SiteSettings;
}) {
  const pathname = usePathname();
  const overrides = translationOverrides ?? {};
  const rawLogoUrl = typeof settings?.site_logo_url === "string" ? settings.site_logo_url : "";
  // JSONB strings may come back wrapped in double-quotes — strip them.
  const trimmed = rawLogoUrl.trim();
  const siteLogoUrl = (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"'))
    ? (() => { try { return JSON.parse(trimmed); } catch { return rawLogoUrl; } })()
    : rawLogoUrl;

  if (isAdminRoute(pathname)) {
    return <LanguageProvider initialLang={initialLang}>{children}</LanguageProvider>;
  }

  return (
    <LanguageProvider initialLang={initialLang} overrides={overrides}>
      <div className="flex min-h-screen flex-col bg-background">
        <Header siteLogoUrl={siteLogoUrl} />
        <main className="flex-1 pb-bottomnav">{children}</main>
        <Footer settings={settings} />
        <BottomNav />
        {/* Site-wide floating Instagram CTA widget */}
        <FloatingInstagramCTA settings={settings} />
        {/* Branded navigation overlay (client-only; keeps 404/308 statuses intact). */}
        <RouteLoadingOverlay logoUrl={siteLogoUrl} />
      </div>
    </LanguageProvider>
  );
}
