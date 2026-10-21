"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, MapPin, Frown, ChevronLeft, ChevronRight } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import type { Category, Job, Location } from "@/types";
import { jobTitles } from "@/lib/job-titles";
import type { PublicBanner } from "@/lib/repositories/public-content";
import { emptyFilters, type JobFiltersState } from "./job-filters";
import JobFilters from "./job-filters-main";
import JobCard from "./job-card";
import { Button } from "@/components/ui/button";
import { setRouteLoading } from "@/components/layout/route-loading-overlay";

const PAGE_SIZES = [6, 12, 24, 48];

/** Windowed page-number list (1 … 4 5 6 … 20) for compact pagination. */
function buildPageList(current: number, total: number): Array<number | "..."> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const wanted = new Set<number>([1, 2, total - 1, total, current - 1, current, current + 1].filter((n) => n >= 1 && n <= total));
  const out: Array<number | "..."> = [];
  let prev = 0;
  for (const n of [...wanted].sort((a, b) => a - b)) {
    if (n - prev > 1) out.push("...");
    out.push(n);
    prev = n;
  }
  return out;
}

export default function JobsView({ jobs, locations, categories, jobTypes, sidebarBanners = [], initialQuery = "", serverSearched = false }: { jobs: Job[]; locations: Location[]; categories: Category[]; jobTypes: string[]; sidebarBanners?: PublicBanner[]; initialQuery?: string; serverSearched?: boolean }) {
  const { t, lang } = useLang();
  const router = useRouter();
  const params = useSearchParams();

  const [filters, setFilters] = useState<JobFiltersState>({
    ...emptyFilters,
    locations: params.get("location") ? [params.get("location")!] : [],
    categories: params.get("category") ? [params.get("category")!] : [],
    featuredOnly: params.get("featured") === "1",
  });
  const [keyword, setKeyword] = useState(initialQuery || params.get("q") || "");
  const [sort, setSort] = useState("recommended");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  // String value only: `useSearchParams()` returns a NEW object on every render,
  // so depending on `params` made this effect fire on every keystroke and reset
  // the input back to the URL's ?q= — which made re-searching impossible.
  const urlQuery = params.get("q") ?? "";

  // Keep the search box in sync when the server performs an FTS navigation.
  useEffect(() => {
    setKeyword(urlQuery);
  }, [urlQuery]);

  /** Enter (or search submit) → server-side full-text search (§72). */
  const runServerSearch = () => {
    const q = keyword.trim();
    const target = q ? `/jobs?q=${encodeURIComponent(q)}` : "/jobs";
    if (window.location.pathname + window.location.search === target) {
      // Re-search with the same term: router.push to the same URL is a no-op,
      // so force the server data to re-run instead. No route-loading overlay —
      // it hides on URL change, which never happens on a same-URL refresh.
      router.refresh();
      return;
    }
    setRouteLoading(true); // programmatic push: the click listener cannot see it
    router.push(target);
  };

  const filtered = useMemo(() => {
    let list = [...jobs];

    // The keyword filter is a CLIENT-side convenience: it narrows the list
    // while the visitor is typing, before the query is sent to the server.
    //
    // It must NOT re-filter the result of a SERVER search, because the two
    // match different things: the server matches title + extra titles +
    // description + company name (+ skills), while this filter only looks at
    // titles, company, category and skills. Re-filtering the server's rows
    // therefore silently DROPPED valid hits — "waitress" returned 12 rows
    // from the database but only 11 were rendered ("Cook" at Jero Jawi
    // matched on its description and was filtered away).
    //
    // So the filter only runs when the current input DIFFERS from the query
    // the server already searched for (i.e. the visitor is refining the
    // search locally). When they are equal, the server's result set is
    // authoritative and is rendered as-is.
    if (keyword && keyword !== initialQuery) {
      const k = keyword.toLowerCase();
      list = list.filter(
        (j) =>
          // Every advertised title counts — a seeker searching "Waitress" must
          // find a posting whose main title is "Bartender" (migration 025).
          jobTitles(j).some((t) => t.toLowerCase().includes(k)) ||
          j.company.toLowerCase().includes(k) ||
          j.category.toLowerCase().includes(k) ||
          (j.skills || []).some((s) => s.toLowerCase().includes(k))
      );
    }
    if (filters.locations.length) {
      list = list.filter((j) =>
        filters.locations.some((slug) => {
          const loc = locations.find((l) => l.slug === slug);
          return loc && (loc.name === j.regency || loc.areas.includes(j.area));
        })
      );
    }
    // Optional area narrowing — areas belong to a single selected location.
    if (filters.areas.length) list = list.filter((j) => filters.areas.includes(j.area));
    if (filters.categories.length) list = list.filter((j) => filters.categories.some((slug) => (j.categorySlugs ?? [j.categorySlug]).includes(slug)));
    if (filters.types.length) list = list.filter((j) => filters.types.includes(j.type));
    if (filters.workModes.length) list = list.filter((j) => filters.workModes.includes(j.workMode));
    if (filters.experience.length) list = list.filter((j) => filters.experience.includes(j.experience));
    if (filters.education.length) list = list.filter((j) => filters.education.includes(j.education));
    if (filters.featuredOnly) list = list.filter((j) => j.tier !== "normal");

    const tierRank: Record<string, number> = { premium: 0, featured: 1, normal: 2 };
    list.sort((a, b) => tierRank[a.tier] - tierRank[b.tier] || a.publishedDaysAgo - b.publishedDaysAgo);

    if (sort === "newest") list.sort((a, b) => a.publishedDaysAgo - b.publishedDaysAgo);
    if (sort === "salary_high") list.sort((a, b) => (b.salaryMax || 0) - (a.salaryMax || 0));
    if (sort === "salary_low") list.sort((a, b) => (a.salaryMin || Infinity) - (b.salaryMin || Infinity));

    return list;
  }, [jobs, locations, keyword, initialQuery, filters, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageIndex = Math.min(Math.max(page, 1), totalPages);
  const visible = filtered.slice((pageIndex - 1) * pageSize, pageIndex * pageSize);
  const pageNumbers = buildPageList(pageIndex, totalPages);

  const sortOptions = [
    { value: "recommended", label: t("sort_recommended") },
    { value: "newest", label: t("sort_newest") },
    { value: "salary_high", label: t("sort_salary_high") },
    { value: "salary_low", label: t("sort_salary_low") },
  ];

  return (
    <>
      <div className="border-b border-border bg-card/40">
        <div className="container-page py-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runServerSearch();
            }}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setPage(1);
                }}
                placeholder={t("keyword")}
                aria-label={t("keyword")}
                className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-11 text-sm outline-none focus:border-primary"
              />
              {/* Inline submit: small magnifying-glass button tucked into the
                  right corner of the search bar (inside the input). */}
              <Button
                type="submit"
                size="icon"
                aria-label={t("hero_search_btn")}
                className="absolute right-1.5 top-1/2 h-7 w-7 -translate-y-1/2 rounded-lg"
              >
                <Search className="h-4 w-4" />
              </Button>
            </div>
            <div className="relative sm:w-52">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <select
                value={filters.locations[0] || ""}
                onChange={(e) => {
                  setPage(1);
                  setFilters((f) => ({ ...f, locations: e.target.value ? [e.target.value] : [], areas: [] }));
                }}
                className="w-full appearance-none rounded-xl border border-border bg-background py-2.5 pl-10 pr-8 text-sm outline-none focus:border-primary"
              >
                <option value="">{t("location")}</option>
                {locations.map((l) => (
                  <option key={l.slug} value={l.slug}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          </form>
          {serverSearched && keyword && (
            <p className="mt-2 text-xs text-muted-foreground">
              {lang === "id"
                ? `Hasil pencarian untuk "${keyword}"`
                : `Search results for "${keyword}"`}
            </p>
          )}
        </div>
      </div>

      <div className="container-page py-6">
        <div className="grid gap-6 md:grid-cols-[260px_1fr]">
          <div className="space-y-6">
            <JobFilters filters={filters} setFilters={(next) => { setPage(1); setFilters(next); }} locations={locations} categories={categories} jobTypes={jobTypes} />
            {sidebarBanners.length > 0 && (
              <div className="space-y-4">
                {sidebarBanners.map((banner) => {
                  const href = banner.linkUrl && /^https?:\/\//i.test(banner.linkUrl) ? banner.linkUrl : null;
                  return (
                    <a
                      key={banner.id}
                      href={href || "#"}
                      target={href ? "_blank" : undefined}
                      rel={href ? "noopener noreferrer" : undefined}
                      className="block overflow-hidden rounded-xl border border-border bg-muted"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={banner.imageUrl} alt={banner.title} className="h-40 w-full object-cover" loading="lazy" />
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">{filtered.length}</span> {t("jobs_count")}
              </p>
              <div className="flex items-center gap-2">
                <label className="hidden text-sm text-muted-foreground sm:inline">{t("sort")}:</label>
                <select
                  value={sort}
                  onChange={(e) => {
                    setPage(1);
                    setSort(e.target.value);
                  }}
                  className="rounded-lg border border-border bg-card py-2 pl-3 pr-8 text-sm outline-none focus:border-primary"
                >
                  {sortOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {visible.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card py-16 text-center">
                <Frown className="h-10 w-10 text-muted-foreground/50" />
                <p className="mt-3 font-semibold text-foreground">{t("no_results")}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t("no_results_sub")}</p>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => {
                    setKeyword("");
                    setFilters(emptyFilters);
                  }}
                >
                  {t("clear_filters")}
                </Button>
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  {visible.map((job) => (
                    <JobCard key={job.id} job={job} />
                  ))}
                </div>
                {totalPages > 1 && (
                  <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
                    <Button variant="outline" size="sm" aria-label={t("pag_prev")} disabled={pageIndex === 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-2.5">
                      <ChevronLeft className="h-4 w-4" />
                    </Button>

                    {pageNumbers.map((entry, idx) =>
                      entry === "..." ? (
                        <span key={`gap-${idx}`} className="px-1 text-muted-foreground" aria-hidden="true">…</span>
                      ) : (
                        <button
                          key={`page-${entry}`}
                          type="button"
                          onClick={() => setPage(entry)}
                          aria-current={entry === pageIndex ? "page" : undefined}
                          className={`flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-sm font-medium transition-colors ${entry === pageIndex ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"}`}
                        >
                          {entry}
                        </button>
                      )
                    )}

                    <Button variant="outline" size="sm" aria-label={t("pag_next")} disabled={pageIndex === totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-2.5">
                      <ChevronRight className="h-4 w-4" />
                    </Button>

                    <label className="ml-2 inline-flex items-center gap-2 text-sm text-muted-foreground">
                      <select
                        value={pageSize}
                        onChange={(e) => {
                          setPageSize(Number(e.target.value));
                          setPage(1);
                        }}
                        aria-label={t("per_page")}
                        className="rounded-lg border border-border bg-card py-1.5 pl-2 pr-7 text-sm outline-none focus:border-primary"
                      >
                        {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                      {t("per_page")}
                    </label>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}