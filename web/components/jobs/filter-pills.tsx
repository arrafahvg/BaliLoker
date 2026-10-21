"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { categoryLabel } from "@/lib/category-label";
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
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {pills.map((pill, idx) => (
        /* The whole chip is the dismiss target: a 14px "X" alone is far below
           the 44px minimum touch size (WCAG 2.5.5), and a nested icon-button
           would be hard to hit. Making the chip the button gives the whole
           badge a 44px tap target on mobile (`min-h-11`) while staying a
           compact 32px on desktop (`sm:min-h-8`).
           `emerald-800` on `emerald-50` measures 7.30:1, comfortably past the
           4.5:1 AA bar for the label. */
        <button
          key={`pill-${idx}`}
          type="button"
          onClick={pill.remove}
          aria-label={`${t("clear_filters")}: ${pill.label}`}
          className="group inline-flex min-h-11 items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 py-1.5 pl-3 pr-2.5 text-sm font-medium text-emerald-800 transition-colors hover:border-emerald-300 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-1 sm:min-h-8"
        >
          {/* `truncate` + a max width keeps a long keyword from stretching the
              chip past the viewport (which would cause horizontal scrolling). */}
          <span className="max-w-[9rem] truncate sm:max-w-[16rem]">{pill.label}</span>
          <X
            className="h-4 w-4 shrink-0 text-emerald-700 transition-colors group-hover:text-emerald-900"
            aria-hidden="true"
          />
        </button>
      ))}

      {/* Secondary action, deliberately quiet so it never outweighs the
          filters themselves: a plain text link in muted grey that only turns
          red on hover. On mobile `ml-auto` parks it at the right edge (it
          drops to its own line once the chips wrap); from `sm` up it sits
          seamlessly right after the last chip instead, so a single row of
          chips is not split by a wide empty gap.
          `text-gray-500` on white is 4.83:1 and `text-red-600` is 4.83:1. */}
      <button
        type="button"
        onClick={onClearAll}
        className="ml-auto rounded-lg px-2 py-1 text-xs font-medium text-gray-500 no-underline transition-colors hover:text-red-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:ml-0 sm:text-sm"
      >
        {t("clear_all")}
      </button>
    </div>
  );
}
