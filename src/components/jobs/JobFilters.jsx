import React from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { locations, categories, jobTypes, experienceLevels, educationLevels, workModes } from "@/data/mockData";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function FilterGroup({ label, children }) {
  return (
    <div className="border-b border-border py-4">
      <p className="mb-2 text-sm font-semibold text-foreground">{label}</p>
      {children}
    </div>
  );
}

export function CheckboxList({ options, value, onChange }) {
  const toggle = (opt) => {
    if (value.includes(opt)) onChange(value.filter((v) => v !== opt));
    else onChange([...value, opt]);
  };
  return (
    <div className="space-y-1.5">
      {options.map((opt) => {
        const checked = value.includes(opt);
        return (
          <label key={opt} className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
            <input
              type="checkbox"
              checked={checked}
              onChange={() => toggle(opt)}
              className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
            />
            <span className="capitalize">{opt}</span>
          </label>
        );
      })}
    </div>
  );
}

export function FilterContent({ filters, setFilters }) {
  const { t } = useLang();
  const set = (key) => (val) => setFilters((f) => ({ ...f, [key]: val }));

  return (
    <div>
      <FilterGroup label={t("location")}>
        <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
          {locations.map((l) => {
            const checked = filters.locations.includes(l.slug);
            return (
              <label key={l.slug} className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    set("locations")(checked ? filters.locations.filter((s) => s !== l.slug) : [...filters.locations, l.slug])
                  }
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                />
                <span>{l.name}</span>
              </label>
            );
          })}
        </div>
      </FilterGroup>

      <FilterGroup label={t("category")}>
        <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
          {categories.map((c) => {
            const checked = filters.categories.includes(c.slug);
            return (
              <label key={c.slug} className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    set("categories")(checked ? filters.categories.filter((s) => s !== c.slug) : [...filters.categories, c.slug])
                  }
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                />
                <span>{c.name}</span>
              </label>
            );
          })}
        </div>
      </FilterGroup>

      <FilterGroup label={t("job_type")}>
        <CheckboxList options={jobTypes} value={filters.types} onChange={set("types")} />
      </FilterGroup>

      <FilterGroup label={t("work_arrangement")}>
        <CheckboxList options={workModes} value={filters.workModes} onChange={set("workModes")} />
      </FilterGroup>

      <FilterGroup label={t("experience")}>
        <CheckboxList options={experienceLevels} value={filters.experience} onChange={set("experience")} />
      </FilterGroup>

      <FilterGroup label={t("education")}>
        <CheckboxList options={educationLevels} value={filters.education} onChange={set("education")} />
      </FilterGroup>

      <FilterGroup label={t("featured_only")}>
        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-foreground">
          <input
            type="checkbox"
            checked={filters.featuredOnly}
            onChange={(e) => set("featuredOnly")(e.target.checked)}
            className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
          />
          <span>{t("featured_jobs")}</span>
        </label>
      </FilterGroup>
    </div>
  );
}

export default function JobFilters({ filters, setFilters }) {
  const { t } = useLang();
  const [open, setOpen] = React.useState(false);

  const activeCount =
    filters.locations.length + filters.categories.length + filters.types.length +
    filters.workModes.length + filters.experience.length + filters.education.length + (filters.featuredOnly ? 1 : 0);

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="w-full justify-between rounded-xl border-border md:hidden"
      >
        <span className="inline-flex items-center gap-2"><SlidersHorizontal className="h-4 w-4" /> {t("filters")}</span>
        {activeCount > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">{activeCount}</span>}
      </Button>

      {/* Desktop sidebar */}
      <aside className="hidden md:block">
        <div className="sticky top-20 rounded-2xl border border-border bg-card p-5">
          <FilterContent filters={filters} setFilters={setFilters} />
        </div>
      </aside>

      {/* Mobile drawer */}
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
              <FilterContent filters={filters} setFilters={setFilters} />
            </div>
            <div className="flex gap-2 border-t border-border p-4">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setFilters({ locations: [], categories: [], types: [], workModes: [], experience: [], education: [], featuredOnly: false })}
              >
                {t("clear_filters")}
              </Button>
              <Button className="flex-1" onClick={() => setOpen(false)}>{t("apply_filters")}</Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}