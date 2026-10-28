"use client";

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
  /**
   * Applies a new filter set. The parent owns the state (it lives in the URL),
   * so this is a plain callback rather than a React state setter.
   */
  setFilters: (next: JobFiltersState) => void;
  locations: Location[];
  categories: Category[];
  jobTypes: string[];
}) {
  const { t, lang } = useLang();
  const selectedLocation = locations.find((l) => l.slug === filters.locations[0]);
  // The parent owns the filter state, so every change is a new state object
  // handed back to it.
  const set = <K extends keyof JobFiltersState>(key: K, value: JobFiltersState[K]) =>
    setFilters({ ...filters, [key]: value });

  return (
    <div>
      {/* Featured-only toggle pinned to the very top of the filter list. */}
      <FilterGroup label={t("featured_only")}>
        <CheckRow
          label={t("featured_jobs")}
          checked={filters.featuredOnly}
          onChange={() => set("featuredOnly", !filters.featuredOnly)}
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
                set("locations", filters.locations.includes(l.slug)
                  ? filters.locations.filter((v) => v !== l.slug)
                  : [...filters.locations, l.slug])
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
                  set("areas", filters.areas.includes(area)
                      ? filters.areas.filter((v) => v !== area)
                      : [...filters.areas, area])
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
                set("categories", filters.categories.includes(c.slug)
                    ? filters.categories.filter((v) => v !== c.slug)
                    : [...filters.categories, c.slug])
              }
            />
          ))}
        </div>
      </FilterGroup>

      <FilterGroup label={t("job_type")}>
        <CheckboxList options={jobTypes} value={filters.types} onChange={(v) => set("types", v)} />
      </FilterGroup>

      <FilterGroup label={t("work_arrangement")}>
        <CheckboxList options={[...workModes]} value={filters.workModes} onChange={(v) => set("workModes", v)} />
      </FilterGroup>

      <FilterGroup label={t("experience")}>
        <CheckboxList options={experienceLevels} value={filters.experience} onChange={(v) => set("experience", v)} />
      </FilterGroup>

      <FilterGroup label={t("education")}>
        <CheckboxList options={educationLevels} value={filters.education} onChange={(v) => set("education", v)} />
      </FilterGroup>
    </div>
  );
}
