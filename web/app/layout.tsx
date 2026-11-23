import type { Metadata } from "next";
import type { Lang } from "@/types";
import "./globals.css";
import Providers from "@/components/providers";
import AnnouncementMarquee from "@/components/home/announcement-marquee";
import { getPublicLayoutData, getPublicSettings } from "@/lib/repositories/public-content";
import { DEFAULT_KEYWORDS } from "@/lib/seo";

/**
 * Favicon is admin-manageable via /admin/settings → Branding (cms_settings.favicon_url).
 *
 * Uses `getPublicSettings` (a separate cache entry). This runs in the same
 * request as the layout's `getPublicLayoutData`, so it is 1 extra KV read on
 * top of that one — it is NOT shared, and is the remaining KV op for a page
 * that has no other cached reads.
 */
export async function generateMetadata(): Promise<Metadata> {
  const settings = await getPublicSettings();
  let favicon = typeof settings.favicon_url === "string" ? settings.favicon_url : "";
  // JSONB strings may come back wrapped in double-quotes — strip them.
  const faviconTrimmed = favicon.trim();
  if (faviconTrimmed.length >= 2 && faviconTrimmed.startsWith('"') && faviconTrimmed.endsWith('"')) {
    try { favicon = JSON.parse(faviconTrimmed); } catch { /* keep raw */ }
  }
  return {
    title: {
      default: "BaliKerja — Loker Bali & Lowongan Kerja di Bali Terbaru",
      template: "%s · BaliKerja",
    },
    description: "Info loker Bali dan lowongan kerja Bali terbaru hari ini. Gratis untuk pencari kerja, pasang lowongan dengan harga murah.",
    keywords: DEFAULT_KEYWORDS,
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
    applicationName: "BaliKerja",
    category: "jobs",
    referrer: "origin",
    // NOTE: each page sets its own canonical explicitly (per-route), so we do
    // NOT set one here — a global canonical "/" would wrongly apply to every
    // CMS / not-found route.
    openGraph: {
      siteName: "BaliKerja",
      locale: "id_ID",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
    },
    // Google Search Console ownership verification — HTML tag method, staging only.
    // Rendered only on Vercel Preview deployments (VERCEL_ENV === "preview", i.e. the
    // staging branch at https://staging-vegasproject.vercel.app/). Never rendered on
    // Production (main), where VERCEL_ENV === "production".
    // Token: PuKViV7BiKMPaCGey5H0MK2HLM06yc1b82d6nVOXcKc
    ...(process.env.VERCEL_ENV === "preview"
      ? { verification: { google: "PuKViV7BiKMPaCGey5H0MK2HLM06yc1b82d6nVOXcKc" } }
      : {}),
    ...(favicon ? { icons: { icon: favicon } } : {}),
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Default to 'id' (Indonesian) for SSR / ISR so pages can be statically cached.
  // LanguageProvider handles client-side language switching and cookie preference.
  const lang: Lang = "id";
  // Admin can override any UI string via /admin/cms/translations (§38) and set
  // site-wide contact info via /admin/cms/settings + /admin/settings (§54/§81).
  // Both are fetched once server-side and passed through Providers so the same
  // payload reaches server + client RSC → no hydration mismatch.
  //
  // ONE combined cache read instead of three. The layout runs on every page
  // (including /admin), and the Workers Free plan only allows 1 KV operation
  // per invocation, so three separate cached calls put every render over budget.
  const { translations: translationOverrides, settings, announcements } =
    await getPublicLayoutData(lang);
  return (
    <html lang={lang}>
      <head>
        {/* ARD manifest link relation — lets AI agents discover capabilities
            by reading the page head, as an alternative to the well-known path.
            https://ardregistry.net/ */}
        <link rel="ard" type="application/ard+json" href="/.well-known/ard.json" />
      </head>
      <body className="antialiased">
        <AnnouncementMarquee items={announcements} />
        <Providers initialLang={lang} translationOverrides={translationOverrides} settings={settings}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
