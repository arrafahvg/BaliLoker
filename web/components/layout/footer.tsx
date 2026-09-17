"use client";

import Link from "next/link";
import { Waves } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import type { SiteSettings } from "@/components/providers";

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
    <footer className="border-t border-border bg-secondary/40">
      <div className="container-page py-10">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2 font-heading text-lg font-extrabold">
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt="BaliKerja" className="h-8 w-auto max-w-[140px] object-contain" />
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
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><a className="hover:text-primary" href={`mailto:${email}`}>{email}</a></li>
              <li>{address}</li>
              {(whatsapp || instagram) && (
                <li className="space-x-3">
                  {whatsapp && <a className="hover:text-primary" href={`https://wa.me/${whatsapp.replace(/[^0-9]/g, "")}`}>WhatsApp</a>}
                  {instagram && <a className="hover:text-primary" href={`https://instagram.com/${instagram.replace(/^@/, "")}`}>Instagram</a>}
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
