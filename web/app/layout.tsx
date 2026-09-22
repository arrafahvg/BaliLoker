import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { Lang } from "@/types";
import "./globals.css";
import Providers from "@/components/providers";
import AnnouncementMarquee from "@/components/home/announcement-marquee";
import { getPublicSettings, getPublicTranslations } from "@/lib/repositories/public-content";
import { getPublicAnnouncements } from "@/lib/repositories/announcement-banners";

export async function generateMetadata(): Promise<Metadata> {
  // Favicon is admin-manageable via /admin/settings → Branding (cms_settings.favicon_url).
  const settings = await getPublicSettings();
  let favicon = typeof settings.favicon_url === "string" ? settings.favicon_url : "";
  // JSONB strings may come back wrapped in double-quotes — strip them.
  const faviconTrimmed = favicon.trim();
  if (faviconTrimmed.length >= 2 && faviconTrimmed.startsWith('"') && faviconTrimmed.endsWith('"')) {
    try { favicon = JSON.parse(faviconTrimmed); } catch { /* keep raw */ }
  }
  return {
    title: {
      default: "BaliKerja — Lowongan Kerja di Bali",
      template: "%s · BaliKerja",
    },
    description: "Temukan lowongan kerja terbaru di Bali. Gratis untuk pencari kerja, pasang lowongan dengan harga murah.",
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
    // Google Search Console ownership verification. Set
    // NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION to the `content` value Google gives
    // you (URL property → "HTML tag" method) and Next.js renders
    // <meta name="google-site-verification" content="...">. Leave unset when
    // verifying via DNS TXT instead (no meta tag is rendered).
    ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
      ? { verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } }
      : {}),
    ...(favicon ? { icons: { icon: favicon } } : {}),
  };
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // The language cookie is shared between server and client, so the first
  // client render always matches the server HTML (prevents hydration mismatch).
  const lang = ((await cookies()).get("balikerja_lang")?.value === "en" ? "en" : "id") as Lang;
  // Admin can override any UI string via /admin/cms/translations (§38) and set
  // site-wide contact info via /admin/cms/settings + /admin/settings (§54/§81).
  // Both are fetched once server-side and passed through Providers so the same
  // payload reaches server + client RSC → no hydration mismatch.
  const [translationOverrides, settings, announcements] = await Promise.all([
    getPublicTranslations(),
    getPublicSettings(),
    getPublicAnnouncements(lang),
  ]);
  return (
    <html lang={lang}>
      <body className="antialiased">
        <AnnouncementMarquee items={announcements} />
        <Providers initialLang={lang} translationOverrides={translationOverrides} settings={settings}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
