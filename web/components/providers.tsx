"use client";

import { usePathname } from "next/navigation";
import { LanguageProvider } from "@/lib/i18n/context";
import type { Lang } from "@/types";
import Header from "./layout/header";
import Footer from "./layout/footer";
import BottomNav from "./layout/bottom-nav";

/**
 * Detects whether the current route is part of the admin section.
 * Admin pages render without the main site chrome (header/footer/bottom-nav).
 */
function isAdminRoute(pathname: string): boolean {
  return pathname.startsWith("/admin");
}

/**
 * Main site wrapper with header, footer, and bottom navigation.
 * Admin routes use their own layout (sidebar-only) and skip the main site chrome.
 */
export default function Providers({
  children,
  initialLang,
}: {
  children: React.ReactNode;
  initialLang?: Lang;
}) {
  const pathname = usePathname();

  if (isAdminRoute(pathname)) {
    return <LanguageProvider initialLang={initialLang}>{children}</LanguageProvider>;
  }

  return (
    <LanguageProvider initialLang={initialLang}>
      <div className="flex min-h-screen flex-col bg-background">
        <Header />
        <main className="flex-1 pb-bottomnav">{children}</main>
        <Footer />
        <BottomNav />
      </div>
    </LanguageProvider>
  );
}