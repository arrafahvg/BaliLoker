import React from "react";
import { Link } from "react-router-dom";
import { Waves, Mail, MessageCircle, Instagram } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";

export default function Footer() {
  const { t } = useLang();
  const year = new Date().getFullYear();

  const linkCols = [
    {
      title: t("footer_links"),
      links: [
        { to: "/", label: t("nav_home") },
        { to: "/jobs", label: t("nav_jobs") },
        { to: "/categories", label: t("nav_categories") },
        { to: "/events", label: t("nav_events") },
        { to: "/post-job", label: t("nav_post") },
        { to: "/admin", label: t("nav_admin") },
      ],
    },
    {
      title: t("footer_legal"),
      links: [
        { to: "/about", label: t("nav_about") },
        { to: "/guide", label: t("nav_guide") },
        { to: "/terms", label: "Syarat & Ketentuan" },
        { to: "/privacy", label: "Kebijakan Privasi" },
        { to: "/refund", label: "Kebijakan Refund" },
      ],
    },
  ];

  return (
    <footer className="mt-20 border-t border-border bg-secondary/40">
      <div className="container-page py-12">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link to="/" className="flex items-center gap-2 font-heading text-lg font-extrabold">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Waves className="h-5 w-5" />
              </span>
              <span>Bali<span className="text-primary">Kerja</span></span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
              {t("footer_about")}
            </p>
            <div className="mt-5 flex items-center gap-3">
              <a href="mailto:halo@balikerja.id" className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-primary" aria-label="Email">
                <Mail className="h-4 w-4" />
              </a>
              <a href="https://wa.me/6281234567890" className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-primary" aria-label="WhatsApp">
                <MessageCircle className="h-4 w-4" />
              </a>
              <a href="https://instagram.com" className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-primary" aria-label="Instagram">
                <Instagram className="h-4 w-4" />
              </a>
            </div>
          </div>

          {linkCols.map((col) => (
            <div key={col.title}>
              <h4 className="text-sm font-semibold text-foreground">{col.title}</h4>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((l) => (
                  <li key={l.to + l.label}>
                    <Link to={l.to} className="text-sm text-muted-foreground transition-colors hover:text-primary">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row">
          <p>© {year} BaliKerja. {t("footer_rights")}</p>
          <p className="flex items-center gap-1.5">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-primary" />
            {t("trust_reviewed")}
          </p>
        </div>
      </div>
    </footer>
  );
}