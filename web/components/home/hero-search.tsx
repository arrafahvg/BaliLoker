"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, MapPin, Tag, Sparkles, ShieldCheck, FileText, ArrowRight } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { categoryLabel } from "@/lib/category-label";
import type { Category, Location } from "@/types";
import { Button } from "@/components/ui/button";
import { SelectDropdown } from "@/components/ui/select-dropdown";
import { setRouteLoading } from "@/components/layout/route-loading-overlay";

export default function HeroSearch({ locations, categories }: { locations: Location[]; categories: Category[] }) {
  const { t, lang } = useLang();
  const router = useRouter();
  const params = useSearchParams();
  const [keyword, setKeyword] = useState(params.get("q") || "");
  const [loc, setLoc] = useState(params.get("location") || "");
  const [cat, setCat] = useState(params.get("category") || "");

  // The dropdown options are derived from the props; an empty value means
  // "nothing chosen yet" and is rendered as the muted placeholder.
  const locationOptions = locations.map((l) => ({ value: l.slug, label: l.name }));
  const categoryOptions = categories.map((c) => ({ value: c.slug, label: categoryLabel(c, lang) }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const sp = new URLSearchParams();
    if (keyword) sp.set("q", keyword);
    if (loc) sp.set("location", loc);
    if (cat) sp.set("category", cat);
    const query = sp.toString();
    const href = query ? `/jobs?${query}` : "/jobs";
    // Submitting the form that is already applied must not start a
    // navigation (see lib/route-navigation.ts).
    if (href === window.location.pathname + window.location.search) return;
    setRouteLoading(true); // programmatic push: the click listener cannot see it
    router.push(href);
  };

  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-primary/[0.06] via-accent/[0.04] to-transparent" />
      <div
        className="absolute inset-0 -z-10 opacity-[0.07]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 30%, hsl(174 58% 26%) 0, transparent 40%), radial-gradient(circle at 80% 20%, hsl(32 88% 56%) 0, transparent 35%)",
        }}
      />
      <div className="container-page pb-10 pt-12 sm:pb-14 sm:pt-16">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary">
            <Sparkles className="h-3.5 w-3.5" /> {t("tagline")}
          </span>
          <h1 className="mt-5 font-heading text-4xl font-extrabold leading-[1.1] tracking-tight text-foreground sm:text-5xl">
            {t("hero_title")}
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground sm:text-lg">{t("hero_subtitle")}</p>
        </div>

        <form
          onSubmit={submit}
          className="mx-auto mt-8 max-w-3xl rounded-2xl border border-border bg-card p-2 shadow-xl shadow-primary/5 sm:rounded-full sm:p-2"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground sm:left-4" />
              <input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder={t("hero_search_placeholder")}
                className="w-full rounded-xl border-0 bg-transparent py-3 pl-10 pr-3 text-sm outline-none placeholder:text-muted-foreground sm:rounded-full sm:pl-11"
              />
            </div>
            {/* Location + category sit side-by-side on desktop (one visual group). */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2">
              <SelectDropdown
                value={loc}
                options={locationOptions}
                onChange={setLoc}
                placeholder={t("hero_location")}
                clearLabel={t("all_locations")}
                icon={<MapPin className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />}
                className="w-full sm:w-48"
                triggerClassName="h-11 w-full justify-start"
                contentClassName="min-w-56"
                aria-label={t("hero_location")}
              />
              <SelectDropdown
                value={cat}
                options={categoryOptions}
                onChange={setCat}
                placeholder={t("hero_category")}
                clearLabel={t("all_categories")}
                icon={<Tag className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />}
                className="w-full sm:w-48"
                triggerClassName="h-11 w-full justify-start"
                contentClassName="min-w-56"
                aria-label={t("hero_category")}
              />
            </div>
            <Button type="submit" size="lg" className="rounded-xl px-6 font-semibold sm:rounded-full">
              <Search className="mr-1.5 h-4 w-4" /> {t("hero_search_btn")}
            </Button>
          </div>
        </form>

        {/* CV Call To Action Banner */}
        <div className="mx-auto mt-6 max-w-3xl">
          <div className="group relative overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-r from-primary/[0.08] via-accent/[0.08] to-primary/[0.03] p-3.5 sm:px-5 sm:py-4 shadow-sm transition-all hover:border-primary/40 hover:shadow-md">
            <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm shadow-primary/20">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                      {t("hero_cv_cta_badge")}
                    </span>
                  </div>
                  <h2 className="mt-0.5 text-xs sm:text-sm font-bold text-foreground">
                    {t("hero_cv_cta_title")}
                  </h2>
                  <p className="mt-0.5 text-[11px] sm:text-xs text-muted-foreground">
                    {t("hero_cv_cta_desc")}
                  </p>
                </div>
              </div>
              <Link
                href="/cv"
                className="inline-flex items-center justify-center gap-1.5 self-start sm:self-center shrink-0 rounded-full bg-primary px-4 py-2 text-xs sm:text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary/90 hover:gap-2 active:scale-95"
              >
                <span>{t("hero_cv_cta_btn")}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-6 flex max-w-3xl flex-col items-center justify-center gap-3 text-sm text-muted-foreground sm:flex-row sm:gap-6">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-primary" /> {t("trust_reviewed")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" /> {t("trust_free")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" /> {t("trust_noreg")}
          </span>
        </div>
      </div>
    </section>
  );
}
