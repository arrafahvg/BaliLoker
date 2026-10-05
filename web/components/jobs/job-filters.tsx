"use client";

import { Dispatch, SetStateAction } from "react";
import { useLang } from "@/lib/i18n/context";
import { categoryLabel } from "@/lib/category-label";
import { experienceLevels, educationLevels, workModes } from "@/data/seed";
import type { Category, Location } from "@/types";

export interface JobFiltersState {
  locations: string[];
  /** Areas nested under `locations[0]` — only meaningful when exactly one location is selected. */
  areas: string[];
  categories: string[];
  types: string[];
  workModes: string[];
  experience: string[];
  education: string[];
  featuredOnly: boolean;
}

export const emptyFilters: JobFiltersState = {
  locations: [],
  areas: [],
  categories: [],
  types: [],
  workModes: [],
  experience: [],
  education: [],
  featuredOnly: false,
};

export function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-border py-4">
      <p className="mb-2 text-sm font-semibold text-foreground">{label}</p>
      {children}
    </div>
  );
}

function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
      />
      <span className="capitalize">{label}</span>
    </label>
  );
}

function CheckboxList({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string[];
  onChange: (v: string[]) => void;
}) {
  const toggle = (opt: string) =>
    value.includes(opt) ? onChange(value.filter((v) => v !== opt)) : onChange([...value, opt]);
  return (
    <div className="space-y-1.5">
      {options.map((opt) => (
        <CheckRow key={opt} label={opt} checked={value.includes(opt)} onChange={() => toggle(opt)} />
      ))}
    </div>
  );
}

export function FilterContent({
  filters,
  setFilters,
  locations,
  categories,
  jobTypes,
}: {
  filters: JobFiltersState;
  setFilters: Dispatch<SetStateAction<JobFiltersState>>;
  locations: Location[];
  categories: Category[];
  jobTypes: string[];
}) {
  const { t, lang } = useLang();
  const selectedLocation = locations.find((l) => l.slug === filters.locations[0]);
  const set = (key: keyof JobFiltersState) => (val: unknown) =>
    setFilters((f) => ({ ...f, [key]: val }) as JobFiltersState);

  return (
    <div>
      {/* Featured-only toggle pinned to the very top of the filter list. */}
      <FilterGroup label={t("featured_only")}>
        <CheckRow
          label={t("featured_jobs")}
          checked={filters.featuredOnly}
          onChange={() => setFilters((f) => ({ ...f, featuredOnly: !f.featuredOnly }))}
        />
      </FilterGroup>

      <FilterGroup label={t("location")}>
        <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
          {locations.map((l) => (
            <CheckRow
              key={l.slug}
              label={l.name}
              checked={filters.locations.includes(l.slug)}
              onChange={() =>
                setFilters((f) => ({
                  ...f,
                  locations: f.locations.includes(l.slug)
                    ? f.locations.filter((s) => s !== l.slug)
                    : [...f.locations, l.slug],
                  // Location changed — drop selected areas so they never leak
                  // across regencies.
                  areas: [],
                }))
              }
            />
          ))}
        </div>
      </FilterGroup>

      <FilterGroup label={t("area_filter")}>
        {filters.locations.length !== 1 || !selectedLocation || selectedLocation.areas.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            {filters.locations.length === 1 ? t("area_hint_none") : t("area_hint_pick")}
          </p>
        ) : (
          <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
            {selectedLocation.areas.map((area) => (
              <CheckRow
                key={area}
                label={area}
                checked={filters.areas.includes(area)}
                onChange={() =>
                  setFilters((f) => ({
                    ...f,
                    areas: f.areas.includes(area) ? f.areas.filter((a) => a !== area) : [...f.areas, area],
                  }))
                }
              />
            ))}
          </div>
        )}
      </FilterGroup>

      <FilterGroup label={t("category")}>
        <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
          {categories.map((c) => (
            <CheckRow
              key={c.slug}
              label={categoryLabel(c, lang)}
              checked={filters.categories.includes(c.slug)}
              onChange={() =>
                setFilters((f) => ({
                  ...f,
                  categories: f.categories.includes(c.slug)
                    ? f.categories.filter((s) => s !== c.slug)
                    : [...f.categories, c.slug],
                }))
              }
            />
          ))}
        </div>
      </FilterGroup>

      <FilterGroup label={t("job_type")}>
        <CheckboxList options={jobTypes} value={filters.types} onChange={set("types")} />
      </FilterGroup>

      <FilterGroup label={t("work_arrangement")}>
        <CheckboxList options={[...workModes]} value={filters.workModes} onChange={set("workModes")} />
      </FilterGroup>

      <FilterGroup label={t("experience")}>
        <CheckboxList options={experienceLevels} value={filters.experience} onChange={set("experience")} />
      </FilterGroup>

      <FilterGroup label={t("education")}>
        <CheckboxList options={educationLevels} value={filters.education} onChange={set("education")} />
      </FilterGroup>
    </div>
  );
}
