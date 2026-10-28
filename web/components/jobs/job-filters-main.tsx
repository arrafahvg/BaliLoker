"use client";

import { useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { FilterContent, type JobFiltersState } from "./job-filters";
import type { Category, Location } from "@/types";

export default function JobFilters({
  filters,
  setFilters,
  onClearAll,
  locations,
  categories,
  jobTypes,
}: {
  filters: JobFiltersState;
  /**
   * Applies a new filter set. The parent owns the state (it lives in the URL),
   * so this is a plain callback rather than a React state setter.
   */
  setFilters: (next: JobFiltersState) => void;
  /** Clears every filter AND the keyword, then resets to page 1. */
  onClearAll?: () => void;
  locations: Location[];
  categories: Category[];
  jobTypes: string[];
}) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);

  const activeCount =
    filters.locations.length +
    filters.areas.length +
    filters.categories.length +
    filters.types.length +
    filters.workModes.length +
    filters.experience.length +
    filters.education.length +
    (filters.featuredOnly ? 1 : 0);

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)} className="w-full justify-between rounded-xl border-border md:hidden">
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4" /> {t("filters")}
        </span>
        {activeCount > 0 && (
          <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">{activeCount}</span>
        )}
      </Button>

      <aside className="hidden md:block">
        <div className="sticky top-20 rounded-2xl border border-border bg-card p-5">
          <FilterContent filters={filters} setFilters={setFilters} locations={locations} categories={categories} jobTypes={jobTypes} />
        </div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-full max-w-sm flex-col bg-background shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h3 className="font-heading text-base font-bold">{t("filters")}</h3>
              <button onClick={() => setOpen(false)} className="rounded-lg p-1.5 hover:bg-secondary" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4">
              <FilterContent filters={filters} setFilters={setFilters} locations={locations} categories={categories} jobTypes={jobTypes} />
            </div>
            <div className="flex gap-2 border-t border-border p-4">
              <Button variant="outline" className="flex-1" onClick={() => onClearAll?.()}>
                {t("clear_all")}
              </Button>
              <Button className="flex-1" onClick={() => setOpen(false)}>
                {t("apply_filters")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
