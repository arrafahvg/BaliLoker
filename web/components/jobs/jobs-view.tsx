"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, MapPin, Frown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import type { Category, Job, Location } from "@/types";
import type { PublicBanner } from "@/lib/repositories/public-content";
import { type JobFiltersState } from "./job-filters";
import JobFilters from "./job-filters-main";
import FilterPills from "./filter-pills";
import JobCard from "./job-card";
import { Button } from "@/components/ui/button";
import { setRouteLoading } from "@/components/layout/route-loading-overlay";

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

/** The filter state carried in the query string. */
function filtersFromParams(params: URLSearchParams): JobFiltersState {
  const list = (key: string) =>
    (params.get(key) ?? "")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
  return {
    locations: list("location"),
    areas: list("area"),
    categories: list("category"),
    types: list("type"),
    workModes: list("work_mode"),
    experience: list("experience"),
    education: list("education"),
    featuredOnly: params.get("featured") === "1",
  };
}

/** Writes the filter state back into the query string. */
function paramsFromFilters(current: URLSearchParams, filters: JobFiltersState): URLSearchParams {
  const params = new URLSearchParams(current);
  const set = (key: string, values: string[]) => {
    if (values.length) params.set(key, values.join(","));
    else params.delete(key);
  };
  set("location", filters.locations);
  set("area", filters.areas);
  set("category", filters.categories);
  set("type", filters.types);
  set("work_mode", filters.workModes);
  set("experience", filters.experience);
  set("education", filters.education);
  if (filters.featuredOnly) params.set("featured", "1");
  else params.delete("featured");
  // A new filter set invalidates the current page number.
  params.delete("page");
  return params;
}

export default function JobsView({
  jobs,
  total,
  page,
  totalPages,
  locations,
  categories,
  jobTypes,
  sidebarBanners = [],
  initialQuery = "",
  serverSearched = false,
}: {
  jobs: Job[];
  /** Total number of matches, from the database (not the size of this page). */
  total: number;
  /** The 1-based page being shown. */
  page: number;
  /** How many pages the result set has. */
  totalPages: number;
  locations: Location[];
  categories: Category[];
  jobTypes: string[];
  sidebarBanners?: PublicBanner[];
  initialQuery?: string;
  serverSearched?: boolean;
}) {
  const { t, lang } = useLang();
  const router = useRouter();
  const params = useSearchParams();

  // The filters live in the URL, so the server does the filtering and the
  // page shows one page of results at a time.
  const filters = useMemo(() => filtersFromParams(params), [params]);
  const [keyword, setKeyword] = useState(initialQuery || params.get("q") || "");
  const sort = params.get("sort") ?? "recommended";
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

  /** Applies a filter change: the URL is the source of truth. */
  const applyFilters = (next: JobFiltersState) => {
    const target = paramsFromFilters(params, next);
    const query = target.toString();
    setRouteLoading(true);
    router.push(query ? `/jobs?${query}` : "/jobs");
  };

  /** Clear every filter AND the keyword, then reset to page 1. */
  const clearAll = () => {
    setKeyword("");
    setRouteLoading(true);
    router.push("/jobs");
  };

  /**
   * Clears only the keyword, keeping the other filters. The URL keeps every
   * other filter so the user does not lose the location/category selection.
   */
  const clearKeyword = () => {
    setKeyword("");
    const target = new URLSearchParams(params);
    target.delete("q");
    // The result set changed, so the current page number is no longer valid.
    target.delete("page");
    setRouteLoading(true);
    router.push(`/jobs?${target.toString()}`);
  };

  /** Navigates to another page of the SAME result set. */
  const goToPage = (next: number) => {
    if (next < 1 || next > totalPages || next === page) return;
    const target = new URLSearchParams(params);
    target.set("page", String(next));
    setRouteLoading(true);
    router.push(`/jobs?${target.toString()}`);
  };

  /** Changes the sort order (server-side, so the URL carries it). */
  const setSort = (value: string) => {
    const target = new URLSearchParams(params);
    if (value === "recommended") target.delete("sort");
    else target.set("sort", value);
    target.delete("page");
    setRouteLoading(true);
    router.push(`/jobs?${target.toString()}`);
  };

  const pageNumbers = buildPageList(page, totalPages);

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
                onChange={(e) => setKeyword(e.target.value)}
                placeholder={t("search_placeholder")}
                aria-label={t("keyword")}
                className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-16 text-sm outline-none focus:border-primary"
              />
              {/* Clear the keyword and re-search immediately. */}
              {keyword && (
                <Button
                  type="button"
                  size="icon"
                  onClick={clearKeyword}
                  aria-label={t("clear_keyword")}
                  className="absolute right-10 top-1/2 h-6 w-6 -translate-y-1/2 rounded-lg"
                >
                  <X className="h-3 w-3" />
                </Button>
              )}
              {/* Inline submit: small magnifying-glass button tucked into the
                  right corner of the search bar (inside the input). */}
              <Button
                type="submit"
                size="icon"
                aria-label={t("hero_search_btn")}
                className="absolute right-2 top-1/2 h-6 w-6 -translate-y-1/2 rounded-lg"
              >
                <Search className="h-3 w-3" />
              </Button>
            </div>
            <div className="relative sm:w-52">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <select
                value={filters.locations[0] || ""}
                onChange={(e) => applyFilters({ ...filters, locations: e.target.value ? [e.target.value] : [], areas: [] })}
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
                : `Search results for "${keyword}"`}</p>
          )}
          <FilterPills
            filters={filters}
            keyword={params.get("q") ?? ""}
            setKeyword={setKeyword}
            onClearAll={clearAll}
            locations={locations}
            categories={categories}
          />
        </div>
      </div>

      <div className="container-page py-6">
        <div className="grid gap-6 md:grid-cols-[260px_1fr]">
          <div className="space-y-6">
            <JobFilters filters={filters} setFilters={applyFilters} onClearAll={clearAll} locations={locations} categories={categories} jobTypes={jobTypes} />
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
                <span className="font-semibold text-foreground">{total}</span> {t("jobs_count")}
              </p>
              <div className="flex items-center gap-2">
                <label className="hidden text-sm text-muted-foreground sm:inline">{t("sort")}:</label>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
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

            {jobs.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card py-16 text-center">
                <Frown className="h-10 w-10 text-muted-foreground/50" />
                <p className="mt-3 font-semibold text-foreground">{t("no_results")}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t("no_results_sub")}</p>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={clearAll}
                >
                  {t("clear_all")}
                </Button>
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  {jobs.map((job) => (
                    <JobCard key={job.id} job={job} />
                  ))}
                </div>
                {totalPages > 1 && (
                  <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
                    <Button variant="outline" size="sm" aria-label={t("pag_prev")} disabled={page <= 1} onClick={() => goToPage(page - 1)} className="px-2.5">
                      <ChevronLeft className="h-4 w-4" />
                    </Button>

                    {pageNumbers.map((entry, idx) =>
                      entry === "..." ? (
                        <span key={`gap-${idx}`} className="px-1 text-muted-foreground" aria-hidden="true">…</span>
                      ) : (
                        <button
                          key={`page-${entry}`}
                          type="button"
                          onClick={() => goToPage(entry)}
                          aria-current={entry === page ? "page" : undefined}
                          className={`flex h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-sm font-medium transition-colors ${entry === page ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"}`}
                        >
                          {entry}
                        </button>
                      )
                    )}

                    <Button variant="outline" size="sm" aria-label={t("pag_next")} disabled={page >= totalPages} onClick={() => goToPage(page + 1)} className="px-2.5">
                      <ChevronRight className="h-4 w-4" />
                    </Button>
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
