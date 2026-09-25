"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Sel } from "./form-fields";
import { cn } from "@/lib/utils";

const MAX_CATEGORIES = 5;

export function CategorySelector({
  categories,
  value,
  onChange,
  id,
  error,
}: {
  categories: { slug: string; name: string }[];
  value: string[];
  onChange: (next: string[]) => void;
  id?: string;
  error?: string;
}) {
  const mainCategory = value[0] ?? "";
  // Existing multi-category jobs open the secondary list immediately so editing
  // never hides already-assigned categories.
  const [showMore, setShowMore] = useState(value.length > 1);
  const secondaryCategories = categories.filter((category) => category.slug !== mainCategory);

  const changeMain = (slug: string) => {
    const rest = value.filter((item) => item !== slug && item !== mainCategory);
    onChange(slug ? [slug, ...rest].slice(0, MAX_CATEGORIES) : rest.slice(0, MAX_CATEGORIES));
  };

  const toggleSecondary = (slug: string, checked: boolean) => {
    if (checked && value.length >= MAX_CATEGORIES) return;
    onChange(checked ? [...new Set([...value, slug])].slice(0, MAX_CATEGORIES) : value.filter((item) => item !== slug));
  };

  return (
    <div id={id} className="space-y-3 rounded-xl border border-input bg-background p-3" role="group" aria-label="Job categories">
      <div>
        <p className="mb-1.5 text-sm font-medium text-foreground">Main category</p>
        <Sel value={mainCategory} onChange={changeMain} placeholder="Select main category">
          {categories.map((category) => (
            <option key={category.slug} value={category.slug}>{category.name}</option>
          ))}
        </Sel>
      </div>

      <button
        type="button"
        onClick={() => setShowMore((current) => !current)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        aria-expanded={showMore}
      >
        {showMore ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
        {showMore ? "Hide additional categories" : "+ Add more categories (optional)"}
      </button>

      {showMore && (
        <div className="grid max-h-44 grid-cols-1 gap-1 overflow-y-auto pr-1 sm:grid-cols-2">
          {secondaryCategories.map((category) => {
            const checked = value.includes(category.slug);
            return (
              <label
                key={category.slug}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors hover:bg-secondary",
                  checked && "bg-primary/5 font-medium text-primary",
                  !checked && value.length >= MAX_CATEGORIES && "cursor-not-allowed opacity-50",
                )}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(event) => toggleSecondary(category.slug, event.target.checked)}
                  disabled={!checked && value.length >= MAX_CATEGORIES}
                  aria-label={category.name}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                />
                <span>{category.name}</span>
              </label>
            );
          })}
          <p className="col-span-full text-xs text-muted-foreground">Select up to {MAX_CATEGORIES} categories total.</p>
        </div>
      )}
      {!showMore && <p className="text-xs text-muted-foreground">You can add up to {MAX_CATEGORIES - 1} more categories.</p>}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
