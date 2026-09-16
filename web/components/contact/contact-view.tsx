"use client";

import { Mail, MessageCircle, MapPin } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import PageHeader from "@/components/layout/page-header";
import type { SiteSettings } from "@/components/providers";

/** Same JSONB-aware settings reader the footer uses (§54/§81). */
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

export default function ContactView({ settings }: { settings?: SiteSettings }) {
  const { t, lang } = useLang();
  // Admin-managed via /admin/settings → Site Details; fallbacks match the footer.
  const email = s(settings, "contact_email", "admin@balikerja.id");
  const address = s(settings, "contact_address", "Bali, Indonesia");
  const whatsapp = s(settings, "contact_whatsapp", "");
  const whatsappHref = whatsapp ? `https://wa.me/${whatsapp.replace(/[^0-9]/g, "")}` : "";
  const rows = [
    { icon: Mail, label: "Email", value: email, href: `mailto:${email}` },
    { icon: MapPin, label: "Location", value: address, href: "" },
  ];
  return (
    <>
      <PageHeader title={t("nav_contact")} subtitle={lang === "id" ? "Hubungi kami" : "Get in touch"} />
      <div className="container-page py-10">
        <div className="mx-auto max-w-md space-y-4">
          {rows.map(({ icon: Icon, label, value, href }) =>
            href ? (
              <a
                key={label}
                href={href}
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/40"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/5 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="text-sm font-semibold text-foreground">{value}</p>
                </div>
              </a>
            ) : (
              <div
                key={label}
                className="flex items-center gap-3 rounded-2xl border border-border bg-card p-5"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/5 text-primary">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="text-sm font-semibold text-foreground">{value}</p>
                </div>
              </div>
            )
          )}
          {whatsapp && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-2xl border border-border bg-[#25D366]/5 p-5 transition-colors hover:bg-[#25D366]/10"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#25D366]/10 text-[#25D366]">
                <MessageCircle className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs text-muted-foreground">WhatsApp</p>
                <p className="text-sm font-semibold text-foreground">{whatsapp}</p>
              </div>
            </a>
          )}
        </div>
      </div>
    </>
  );
}