"use client";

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
  const toggle = (slug: string, checked: boolean) => {
    if (checked && value.length >= MAX_CATEGORIES) return;
    onChange(checked ? [...new Set([...value, slug])].slice(0, MAX_CATEGORIES) : value.filter((item) => item !== slug));
  };

  return (
    <div id={id} className="space-y-2 rounded-xl border border-input bg-background p-3" role="group" aria-label="Job categories">
      <div className="grid max-h-44 grid-cols-1 gap-1 overflow-y-auto pr-1 sm:grid-cols-2">
        {categories.map((category) => {
          const checked = value.includes(category.slug);
          return (
            <label
              key={category.slug}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors hover:bg-secondary",
                checked && "bg-primary/5 font-medium text-primary",
              )}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => toggle(category.slug, e.target.checked)}
                disabled={!checked && value.length >= MAX_CATEGORIES}
                aria-label={category.name}
                className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
              />
              <span>{category.name}</span>
            </label>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">Select up to {MAX_CATEGORIES} categories.</p>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
