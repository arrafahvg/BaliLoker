"use client";

import { Plus, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { MAX_EXTRA_TITLES, TITLE_MAX, TITLE_MIN } from "@/lib/job-titles";

/**
 * Repeatable "additional titles / roles" input shared by every posting form
 * (public wizard, admin create, admin draft review, employer re-edit).
 *
 * All titles are equal: the primary title stays the headline (slug/SEO) and
 * these extra roles are advertised and searched with the same weight. The first
 * row is always visible so the option is discoverable, and values are passed
 * through raw (empty rows included) — the caller cleans them with
 * `parseExtraTitles()` from lib/job-titles.
 */
export function ExtraTitlesField({
  values,
  onChange,
  label,
  hint,
  placeholder,
  addLabel,
  removeLabel,
  invalidText,
}: {
  values: string[];
  onChange: (next: string[]) => void;
  label: string;
  hint: string;
  placeholder: string;
  addLabel: string;
  removeLabel: string;
  /** Shown when a filled row breaks the 3–120 rule or too many rows are used. */
  invalidText: string;
}) {
  const hasRows = values.length > 0;
  const rows = hasRows ? values : [];
  const filled = rows.filter((r) => r.trim()).length;
  const invalid = (value: string) => {
    const len = value.trim().length;
    return len > 0 && (len < TITLE_MIN || len > TITLE_MAX);
  };
  const anyInvalid = rows.some(invalid) || filled > MAX_EXTRA_TITLES;
  // Stop offering more rows once the cap is reached, so the form can never be
  // pushed into an "over the limit" state by clicking Add.
  const canAdd = hasRows && filled < MAX_EXTRA_TITLES && rows.length <= MAX_EXTRA_TITLES;

  const update = (index: number, value: string) => {
    const next = [...rows];
    next[index] = value;
    onChange(next);
  };
  const remove = (index: number) => onChange(rows.filter((_, i) => i !== index));

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-foreground">{label}</p>
      {hasRows ? (
        <>
          {rows.map((value, index) => (
        <div key={index} className="flex items-center gap-2">
          <Input
            value={value}
            onChange={(e) => update(index, e.target.value)}
            placeholder={placeholder}
            aria-label={`${label} ${index + 1}`}
            aria-invalid={invalid(value) || undefined}
          />
          {rows.length > 1 && (
            <button
              type="button"
              onClick={() => remove(index)}
              aria-label={removeLabel}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
            </div>
          ))}
        </>
      ) : (
        <button
          type="button"
          onClick={() => onChange([""])}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden /> {addLabel}
        </button>
      )}
      {anyInvalid && <p className="text-xs text-destructive">{invalidText}</p>}
      {canAdd && (
        <button
          type="button"
          onClick={() => onChange([...rows, ""])}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden /> {addLabel}
        </button>
      )}
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
