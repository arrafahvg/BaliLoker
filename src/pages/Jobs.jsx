import React, { useMemo, useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, MapPin, SlidersHorizontal, Frown } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { jobs, locations } from "@/data/mockData";
import JobCard from "@/components/jobs/JobCard";
import JobFilters from "@/components/jobs/JobFilters";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 6;

export default function Jobs() {
  const { t } = useLang();
  const [params, setParams] = useSearchParams();

  const [filters, setFilters] = useState({
    locations: params.get("location") ? [params.get("location")] : [],
    categories: [],
    types: [],
    workModes: [],
    experience: [],
    education: [],
    featuredOnly: params.get("featured") === "1",
  });
  const [keyword, setKeyword] = useState(params.get("q") || "");
  const [sort, setSort] = useState("recommended");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const next = new URLSearchParams();
    if (keyword) next.set("q", keyword);
    if (filters.locations[0]) next.set("location", filters.locations[0]);
    if (filters.featuredOnly) next.set("featured", "1");
    setParams(next, { replace: true });
    setPage(1);
  }, [keyword, filters, setParams]);

  const filtered = useMemo(() => {
    let list = [...jobs];

    if (keyword) {
      const k = keyword.toLowerCase();
      list = list.filter(
        (j) =>
          j.title.toLowerCase().includes(k) ||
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
    if (filters.categories.length) list = list.filter((j) => filters.categories.includes(j.categorySlug));
    if (filters.types.length) list = list.filter((j) => filters.types.includes(j.type));
    if (filters.workModes.length) list = list.filter((j) => filters.workModes.includes(j.workMode));
    if (filters.experience.length) list = list.filter((j) => filters.experience.includes(j.experience));
    if (filters.education.length) list = list.filter((j) => filters.education.includes(j.education));
    if (filters.featuredOnly) list = list.filter((j) => j.tier !== "normal");

    const tierRank = { premium: 0, featured: 1, normal: 2 };
    list.sort((a, b) => tierRank[a.tier] - tierRank[b.tier] || a.publishedDaysAgo - b.publishedDaysAgo);

    if (sort === "newest") list.sort((a, b) => a.publishedDaysAgo - b.publishedDaysAgo);
    if (sort === "salary_high") list.sort((a, b) => (b.salaryMax || 0) - (a.salaryMax || 0));
    if (sort === "salary_low") list.sort((a, b) => (a.salaryMin || Infinity) - (b.salaryMin || Infinity));

    return list;
  }, [keyword, filters, sort]);

  const visible = filtered.slice(0, page * PAGE_SIZE);
  const hasMore = visible.length < filtered.length;

  const sortOptions = [
    { value: "recommended", label: t("sort_recommended") },
    { value: "newest", label: t("sort_newest") },
    { value: "salary_high", label: t("sort_salary_high") },
    { value: "salary_low", label: t("sort_salary_low") },
  ];

  return (
    <>
      <PageHeader title={t("jobs_title")} subtitle={`${filtered.length} ${t("jobs_count")}`} />

      {/* Primary search bar (always visible) */}
      <div className="border-b border-border bg-card">
        <div className="container-page py-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder={t("keyword")}
                className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-3 text-sm outline-none focus:border-primary"
              />
            </div>
            <div className="relative sm:w-52">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <select
                value={filters.locations[0] || ""}
                onChange={(e) => setFilters((f) => ({ ...f, locations: e.target.value ? [e.target.value] : [] }))}
                className="w-full appearance-none rounded-xl border border-border bg-background py-2.5 pl-10 pr-8 text-sm outline-none focus:border-primary"
              >
                <option value="">{t("location")}</option>
                {locations.map((l) => (
                  <option key={l.slug} value={l.slug}>{l.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="container-page py-6">
        <div className="grid gap-6 md:grid-cols-[260px_1fr]">
          <JobFilters filters={filters} setFilters={setFilters} />

          <div>
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground"><span className="font-semibold text-foreground">{filtered.length}</span> {t("jobs_count")}</p>
              <div className="flex items-center gap-2">
                <label className="hidden text-sm text-muted-foreground sm:inline">{t("sort")}:</label>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="rounded-lg border border-border bg-card py-2 pl-3 pr-8 text-sm outline-none focus:border-primary"
                >
                  {sortOptions.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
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
                    setFilters({ locations: [], categories: [], types: [], workModes: [], experience: [], education: [], featuredOnly: false });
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
                {hasMore && (
                  <div className="mt-8 flex justify-center">
                    <Button variant="outline" onClick={() => setPage((p) => p + 1)} className="rounded-full px-8">
                      {t("view_all")}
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