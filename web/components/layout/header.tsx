"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, ShieldCheck, X, Waves } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import LanguageSwitcher from "./language-switcher";

export default function Header({ siteLogoUrl = "" }: { siteLogoUrl?: string }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  // Show the admin shortcut when the visitor has an active admin session
  // (§45: this is a convenience link only — authorization stays server-side).
  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    const check = async () => {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user?.id;
      if (!uid) {
        if (!cancelled) setIsAdmin(false);
        return;
      }
      const { data: admin } = await supabase
        .from("admins")
        .select("id")
        .eq("id", uid)
        .eq("is_active", true)
        .maybeSingle();
      if (!cancelled) setIsAdmin(Boolean(admin));
    };

    void check();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      if (!cancelled) check();
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const links = [
    { to: "/", label: t("nav_home") },
    { to: "/jobs", label: t("nav_jobs") },
    { to: "/categories", label: t("nav_categories") },
    { to: "/about", label: t("nav_about") },
    { to: "/contact", label: t("nav_contact") },
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/70 bg-background/80 backdrop-blur-md">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2 font-heading text-lg font-extrabold tracking-tight">
          {siteLogoUrl ? (
            // Admin-uploaded logo via /admin/settings → Branding.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={siteLogoUrl} alt="BaliKerja" className="h-9 w-auto max-w-[160px] object-contain" />
          ) : (
            <>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Waves className="h-5 w-5" />
              </span>
              <span>
                Bali<span className="text-primary">Kerja</span>
              </span>
            </>
          )}
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link
              key={l.to}
              href={l.to}
              className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitcher className="hidden sm:inline-flex" />
          {isAdmin && (
            <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex font-semibold">
              <Link href="/admin">
                <ShieldCheck className="mr-1 h-4 w-4" /> {t("nav_admin")}
              </Link>
            </Button>
          )}
          <Button asChild size="sm" className="hidden sm:inline-flex font-semibold shadow-sm">
            <Link href="/post-job">{t("nav_post")}</Link>
          </Button>
          <button
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-foreground md:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label="Menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border bg-background md:hidden">
          <nav className="container-page flex flex-col py-2">
            {links.map((l) => (
              <Link
                key={l.to}
                href={l.to}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-medium text-foreground hover:bg-secondary"
              >
                {l.label}
              </Link>
            ))}
            <div className="flex items-center justify-between px-3 py-3">
              <LanguageSwitcher />
              <div className="flex items-center gap-2">
                {isAdmin && (
                  <Button asChild size="sm" variant="outline" className="font-semibold" onClick={() => setOpen(false)}>
                    <Link href="/admin">
                      <ShieldCheck className="mr-1 h-4 w-4" /> {t("nav_admin")}
                    </Link>
                  </Button>
                )}
                <Button asChild size="sm" className="font-semibold" onClick={() => setOpen(false)}>
                  <Link href="/post-job">{t("nav_post")}</Link>
                </Button>
              </div>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}