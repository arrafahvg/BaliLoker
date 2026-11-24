"use client";

import Image from "next/image";
import Link from "next/link";
import { Mail, MapPin, MessageCircle, Waves } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import type { SiteSettings } from "@/components/providers";
import { FrangipaniVector } from "@/components/home/balinese-section-vectors";

/**
 * Instagram glyph (lucide dropped brand icons, so inline the classic
 * rounded-rect + lens + dot mark in the same 24×24 stroke style).
 */
function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function s(settings: SiteSettings | undefined, key: string, fallback: string): string {
  let v = settings?.[key];
  if (typeof v === "string" && v.trim()) {
    // JSONB strings may come back wrapped in double-quotes — strip them.
    const trimmed = v.trim();
    if (trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')) {
      try { v = JSON.parse(trimmed); } catch { /* fall through */ }
    }
    return typeof v === "string" ? v : fallback;
  }
  return fallback;
}

export default function Footer({ settings }: { settings?: SiteSettings }) {
  const { t } = useLang();
  const logoUrl = s(settings, "site_logo_url", "");
  const email = s(settings, "contact_email", "admin@balikerja.id");
  const address = s(settings, "contact_address", "Bali, Indonesia");
  const whatsapp = s(settings, "contact_whatsapp", "");
  const instagram = s(settings, "contact_instagram", "");
  return (
    <footer className="relative isolate overflow-hidden bg-gradient-to-b from-secondary/25 to-secondary/40">
      <FrangipaniVector />
      <div className="container-page relative z-10 py-10">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2 font-heading text-lg font-extrabold">
              {logoUrl ? (
                // next/image: auto WebP/AVIF + resize. Explicit dimensions prevent CLS.
                <Image
                  src={logoUrl}
                  alt="BaliKerja"
                  width={140}
                  height={32}
                  className="h-8 w-auto max-w-[140px] object-contain"
                  unoptimized={logoUrl.startsWith("http") && !logoUrl.includes("supabase")}
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <Waves className="h-4 w-4" />
                </span>
              )}
              {!logoUrl && <span>Bali<span className="text-primary">Kerja</span></span>}
            </div>
            <p className="mt-3 max-w-xs text-sm text-muted-foreground">{t("footer_about")}</p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{t("footer_links")}</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><Link className="hover:text-primary" href="/jobs">{t("nav_jobs")}</Link></li>
              <li><Link className="hover:text-primary" href="/categories">{t("nav_categories")}</Link></li>
              <li><Link className="hover:text-primary" href="/events">{t("nav_events")}</Link></li>
              <li><Link className="hover:text-primary" href="/artikel">{t("nav_articles")}</Link></li>
              <li><Link className="hover:text-primary" href="/cv">{t("nav_cv")}</Link></li>
              <li><Link className="hover:text-primary" href="/post-job">{t("nav_post")}</Link></li>
              <li><Link className="hover:text-primary" href="/pricing">{t("nav_pricing")}</Link></li>
              <li><Link className="hover:text-primary" href="/about">{t("nav_about")}</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{t("footer_support")}</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><Link className="hover:text-primary" href="/contact">{t("nav_contact")}</Link></li>
              <li><Link className="hover:text-primary" href="/guide">{t("footer_guide")}</Link></li>
              <li><Link className="hover:text-primary" href="/faq">{t("footer_faq")}</Link></li>
              <li><Link className="hover:text-primary" href="/terms">{t("footer_terms")}</Link></li>
              <li><Link className="hover:text-primary" href="/privacy">{t("footer_privacy")}</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{t("footer_contact")}</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-primary" />
                <a className="hover:text-primary" href={`mailto:${email}`}>{email}</a>
              </li>
              <li className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-primary" />
                <span>{address}</span>
              </li>
              {whatsapp && (
                <li className="flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 shrink-0 text-[#25D366]" />
                  {/* Plain number, not a wa.me link (owner request). */}
                  <span>{whatsapp}</span>
                </li>
              )}
              {instagram && (
                <li className="flex items-center gap-2">
                  <InstagramIcon className="h-4 w-4 shrink-0 text-[#E1306C]" />
                  {/* Show the handle itself, not a link (owner request). */}
                  <span>@{instagram.replace(/^@/, "")}</span>
                </li>
              )}
            </ul>
          </div>
        </div>
        <div className="mt-8 border-t border-border pt-6 text-center text-xs text-muted-foreground">
          © {new Date().getFullYear()} BaliKerja. {t("footer_rights")}
        </div>
      </div>
    </footer>
  );
}
