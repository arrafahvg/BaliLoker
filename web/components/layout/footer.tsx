"use client";

import Link from "next/link";
import { Waves } from "lucide-react";
import { useLang } from "@/lib/i18n/context";

export default function Footer() {
  const { t } = useLang();
  return (
    <footer className="border-t border-border bg-secondary/40">
      <div className="container-page py-10">
        <div className="grid gap-8 sm:grid-cols-3">
          <div>
            <div className="flex items-center gap-2 font-heading text-lg font-extrabold">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Waves className="h-4 w-4" />
              </span>
              Bali<span className="text-primary">Kerja</span>
            </div>
            <p className="mt-3 max-w-xs text-sm text-muted-foreground">{t("footer_about")}</p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{t("footer_links")}</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><Link className="hover:text-primary" href="/jobs">{t("nav_jobs")}</Link></li>
              <li><Link className="hover:text-primary" href="/categories">{t("nav_categories")}</Link></li>
              <li><Link className="hover:text-primary" href="/post-job">{t("nav_post")}</Link></li>
              <li><Link className="hover:text-primary" href="/about">{t("nav_about")}</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">{t("footer_contact")}</h3>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><Link className="hover:text-primary" href="/contact">{t("nav_contact")}</Link></li>
              <li>admin@balikerja.id</li>
              <li>Bali, Indonesia</li>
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