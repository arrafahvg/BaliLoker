"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Menu, ShieldCheck, X, Waves, ChevronDown } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import LanguageSwitcher from "./language-switcher";

export default function Header({ siteLogoUrl = "" }: { siteLogoUrl?: string }) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const aboutRef = useRef<HTMLDivElement>(null);

  // Close the About dropdown when clicking outside it.
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (aboutRef.current && !aboutRef.current.contains(e.target as Node)) {
        setAboutOpen(false);
      }
    };
    if (aboutOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [aboutOpen]);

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

    const runCheck = () => {
      if (typeof window !== "undefined" && "requestIdleCallback" in window) {
        window.requestIdleCallback(() => void check());
      } else {
        setTimeout(() => void check(), 1000);
      }
    };
    runCheck();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      if (!cancelled) check();
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const mainLinks = [
    { to: "/", label: t("nav_home") },
    { to: "/jobs", label: t("nav_jobs") },
    { to: "/categories", label: t("nav_categories") },
    { to: "/events", label: t("nav_events") },
    { to: "/artikel", label: t("nav_articles") },
    { to: "/cv", label: t("nav_cv") },
  ];
  // About is a dropdown that also groups Pricing and Contact (§nav).
  const aboutLinks = [
    { to: "/about", label: t("nav_about") },
    { to: "/pricing", label: t("nav_pricing") },
    { to: "/contact", label: t("nav_contact") },
  ];

  return (
    <header
      data-mobile-menu-open={open ? "true" : "false"}
      className="sticky top-0 z-40 w-full border-b border-border/70 bg-background/80 backdrop-blur-md"
    >
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2 font-heading text-lg font-extrabold tracking-tight">
          {siteLogoUrl ? (
            // No `priority` - the logo is only 36 px tall and must NOT become
            // the LCP candidate. priority injects a preload hint that makes Lighthouse
            // select this tiny image as LCP, failing the minimum-size threshold (NO_LCP
            // on desktop). The <h1> in HeroSearch is the correct LCP element.
            // Explicit width and height prevent layout shifts (CLS).
            <Image
              src={siteLogoUrl}
              alt="BaliKerja"
              width={140}
              height={36}
              className="h-9 w-auto max-w-[160px] object-contain"
              unoptimized={siteLogoUrl.startsWith("http") && !siteLogoUrl.includes("supabase")}
            />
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
          {mainLinks.map((l) => (
            <Link
              key={l.to}
              href={l.to}
              className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              {l.label}
            </Link>
          ))}
          <div
            ref={aboutRef}
            className="relative"
          >
            <button
              type="button"
              onClick={() => setAboutOpen((v) => !v)}
              aria-expanded={aboutOpen}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              {t("nav_about")}
              <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", aboutOpen && "rotate-180")} />
            </button>
            {aboutOpen && (
              <div className="absolute left-0 top-full z-50 w-44 rounded-xl border border-border bg-background py-1.5 shadow-lg">
                {aboutLinks.map((l) => (
                  <Link
                    key={l.to}
                    href={l.to}
                    onClick={() => setAboutOpen(false)}
                    className="block px-4 py-2 text-sm text-foreground transition-colors hover:bg-secondary"
                  >
                    {l.label}
                  </Link>
                ))}
              </div>
            )}
          </div>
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
            {mainLinks.map((l) => (
              <Link
                key={l.to}
                href={l.to}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-3 text-sm font-medium text-foreground hover:bg-secondary"
              >
                {l.label}
              </Link>
            ))}
            <p className="px-3 pt-3 pb-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
              {t("nav_about")}
            </p>
            {aboutLinks.map((l) => (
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
