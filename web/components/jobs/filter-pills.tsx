"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { categoryLabel } from "@/lib/category-label";
import { Button } from "@/components/ui/button";
import { setRouteLoading } from "@/components/layout/route-loading-overlay";
import type { JobFiltersState } from "./job-filters";
import type { Category, Location } from "@/types";

interface FilterPillsProps {
  filters: JobFiltersState;
  /** Active keyword from the URL (?q=). */
  keyword: string;
  setKeyword: (value: string) => void;
  onClearAll: () => void;
  locations: Location[];
  categories: Category[];
}

type Removable = {
  label: string;
  remove: () => void;
};

export default function FilterPills({
  filters,
  keyword,
  setKeyword,
  onClearAll,
  locations,
  categories,
}: FilterPillsProps) {
  const { t, lang } = useLang();
  const router = useRouter();
  const params = useSearchParams();

  const locationLookup = Object.fromEntries(locations.map((l) => [l.slug, l.name]));
  const categoryLookup = Object.fromEntries(categories.map((c) => [c.slug, categoryLabel(c, lang)]));

  const pills: Removable[] = [];

  if (keyword) {
    pills.push({
      label: keyword,
      remove: () => {
        setKeyword("");
        const next = new URLSearchParams(params);
        next.delete("q");
        // The result set changed, so the current page number is no longer valid.
        next.delete("page");
        setRouteLoading(true);
        router.push(`/jobs?${next.toString()}`);
      },
    });
  }

  /** Remove one value from a comma-separated list in the query string. */
  const removeList = (urlKey: string, value: string) => {
    const next = new URLSearchParams(params);
    const cur = (next.get(urlKey) ?? "").split(",").filter(Boolean);
    const filtered = cur.filter((x) => x !== value);
    if (filtered.length) next.set(urlKey, filtered.join(","));
    else next.delete(urlKey);
    // The result set changed, so the current page number is no longer valid.
    next.delete("page");
    setRouteLoading(true);
    router.push(`/jobs?${next.toString()}`);
  };

  for (const v of filters.locations) {
    pills.push({
      label: locationLookup[v] ?? v,
      remove: () => removeList("location", v),
    });
  }
  for (const v of filters.areas) {
    pills.push({ label: v, remove: () => removeList("area", v) });
  }
  for (const v of filters.categories) {
    pills.push({
      label: categoryLookup[v] ?? v,
      remove: () => removeList("category", v),
    });
  }
  for (const v of filters.types) {
    pills.push({ label: v, remove: () => removeList("type", v) });
  }
  for (const v of filters.workModes) {
    pills.push({ label: v, remove: () => removeList("work_mode", v) });
  }
  for (const v of filters.experience) {
    pills.push({ label: v, remove: () => removeList("experience", v) });
  }
  for (const v of filters.education) {
    pills.push({ label: v, remove: () => removeList("education", v) });
  }
  if (filters.featuredOnly) {
    pills.push({
      label: t("featured_jobs"),
      remove: () => {
        const next = new URLSearchParams(params);
        next.delete("featured");
        // The result set changed, so the current page number is no longer valid.
        next.delete("page");
        setRouteLoading(true);
        router.push(`/jobs?${next.toString()}`);
      },
    });
  }

  if (pills.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2 mb-3">
      {pills.map((pill, idx) => (
        <Button
          key={`pill-${idx}`}
          variant="outline"
          size="sm"
          onClick={pill.remove}
          className="px-2 py-1.5 text-xs gap-1.5 border-border"
          aria-label={`${t("clear_filters")}: ${pill.label}`}
        >
          {pill.label}
          <X className="h-3 w-3 shrink-0" aria-hidden="true" />
        </Button>
      ))}
      <Button variant="outline" size="sm" onClick={onClearAll}>
        {t("clear_all")}
      </Button>
    </div>
  );
}
