"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, MapPin, Frown, ChevronLeft, ChevronRight, X, ArrowUpDown } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import type { Category, Job, Location } from "@/types";
import type { PublicBanner } from "@/lib/repositories/public-content";
import { type JobFiltersState } from "./job-filters";
import JobFilters from "./job-filters-main";
import FilterPills from "./filter-pills";
import JobCard from "./job-card";
import { Button } from "@/components/ui/button";
import { SelectDropdown } from "@/components/ui/select-dropdown";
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

/** The sort orders the database RPC supports (mirrors app/jobs/page.tsx). */
const SORT_VALUES = ["recommended", "newest", "salary_high", "salary_low"] as const;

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

  // Restore scroll position when returning to /jobs from a job detail page.
  // Next.js App Router auto-scrolls-to-top on client navigation, so we must
  // set scrollRestoration='manual' and restore after the DOM has painted.
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.history.scrollRestoration = "manual";
    }
    const saved = sessionStorage.getItem("jobs-scroll-position");
    if (saved) {
      const y = Number.parseInt(saved, 10);
      if (Number.isFinite(y) && y > 0) {
        // Use setTimeout so Next.js finishes its own scroll-to-top first,
        // then we scroll back to the saved position.
        setTimeout(() => {
          window.scrollTo(0, y);
        }, 0);
      }
      sessionStorage.removeItem("jobs-scroll-position");
    }
  }, []);

  // The filters live in the URL, so the server does the filtering and the
  // page shows one page of results at a time.
  const filters = useMemo(() => filtersFromParams(params), [params]);
  const [keyword, setKeyword] = useState(initialQuery || params.get("q") || "");
  // The server already falls back to "recommended" for an unknown ?sort=, but
  // the client has to agree: a raw URL value that is not in the list would
  // leave the dropdown with nothing selected (and therefore a blank label).
  const sortParam = params.get("sort") ?? "recommended";
  const sort = (SORT_VALUES as readonly string[]).includes(sortParam) ? sortParam : "recommended";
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
    // Nothing changed: navigating to the URL that is already open would
    // leave the route-loading overlay on screen (it waits for the URL to
    // change) and it would swallow the next click.
    if (query === params.toString()) return;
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
    const query = target.toString();
    // Re-picking the sort that is already active must not start a
    // navigation (see lib/route-navigation.ts).
    if (query === params.toString()) return;
    setRouteLoading(true);
    router.push(`/jobs?${query}`);
  };

  const pageNumbers = buildPageList(page, totalPages);

  const sortOptions = [
    { value: "recommended", label: t("sort_recommended") },
    { value: "newest", label: t("sort_newest") },
    { value: "salary_high", label: t("sort_salary_high") },
    { value: "salary_low", label: t("sort_salary_low") },
  ];

  // Options for the location dropdown in the search bar.
  const locationOptions = locations.map((l) => ({ value: l.slug, label: l.name }));
  return (
    <>
      <div className="border-b border-border bg-card/40">
        <div className="container-page py-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runServerSearch();
            }}
            className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:gap-3"
          >
            {/* Search field. On mobile it is full width on its own row; on
                desktop it flexes while the location select keeps a fixed
                width, so the two sit side by side at a ~4:1 ratio. */}
            <div className="relative w-full min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder={t("search_placeholder")}
                aria-label={t("keyword")}
                className={cn(
                  "h-11 w-full rounded-xl border border-border bg-background pl-10 text-sm outline-none transition-colors focus:border-primary",
                  // Reserve room for the clear "X" only while there is a keyword.
                  keyword ? "pr-20" : "pr-12"
                )}
              />
              {/* The two icon buttons live in one absolutely positioned group so
                  they can never overlap each other, whatever the input width. */}
              <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
                {/* Clear the keyword and re-search immediately. */}
                {keyword && (
                  <Button
                    type="button"
                    size="icon"
                    onClick={clearKeyword}
                    aria-label={t("clear_keyword")}
                    className="h-8 w-8 rounded-full sm:h-7 sm:w-7"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                )}
                {/* Inline submit: small magnifying-glass button tucked into the
                    right corner of the search bar (inside the input). */}
                <Button
                  type="submit"
                  size="icon"
                  aria-label={t("hero_search_btn")}
                  className="h-8 w-8 rounded-full sm:h-7 sm:w-7"
                >
                  <Search className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <SelectDropdown
              value={filters.locations[0] || ""}
              options={locationOptions}
              onChange={(v) => applyFilters({ ...filters, locations: v ? [v] : [], areas: [] })}
              placeholder={t("location")}
              clearLabel={t("all_locations")}
              icon={<MapPin className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />}
              className="w-full sm:w-60"
              triggerClassName="h-11 w-full justify-start"
              contentClassName="min-w-56"
              aria-label={t("location")}
            />
          </form>
          {serverSearched && keyword && (
            /* Summary of the active search, sitting directly above the filter
               chips. `text-gray-500` on the white header measures 4.83:1, which
               clears the 4.5:1 AA bar for this small text. */
            <p className="mt-3 text-xs text-gray-500 sm:text-sm">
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
                      className="relative block h-40 overflow-hidden rounded-xl border border-border bg-muted"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <Image
                        src={banner.imageUrl}
                        alt={banner.title}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 260px"
                        unoptimized={banner.imageUrl.startsWith("http") && !banner.imageUrl.includes("supabase")}
                      />
                    </a>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <div className="mb-4 flex w-full flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
              <p className="text-sm font-semibold text-gray-700">
                <span className="font-bold text-emerald-800">{total}</span> {t("jobs_count")}
              </p>
              {/* The "Urutkan:" label lives INSIDE the pill, so the control
                  reads as one object instead of a stray label next to a
                  native select. */}
              <SelectDropdown
                value={sort}
                options={sortOptions}
                onChange={setSort}
                icon={<ArrowUpDown className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />}
                prefix={<span className="font-normal text-gray-400">{t("sort")}:</span>}
              />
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
