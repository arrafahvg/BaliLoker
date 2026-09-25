"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { categories, jobTypes, locations } from "@/data/seed";
import { Input, Textarea } from "@/components/ui/input";
import RichTextEditor from "@/components/ui/rich-text-editor";
import { Field, Sel, CheckToggle, Err } from "./form-fields";
import { ImageUpload } from "./image-upload";
import { ExtraTitlesField } from "./extra-titles-field";
import { TITLE_MAX, TITLE_MIN } from "@/lib/job-titles";
import type { PostForm } from "./post-job-view";

export type SetFn = <K extends keyof PostForm>(key: K, val: PostForm[K]) => void;

/** Benefit presets offered as quick checkboxes (stored into the benefits list). */
export const BENEFIT_OPTIONS = [
  "BPJS Kesehatan",
  "BPJS Ketenagakerjaan",
  "Tunjangan Transport",
  "Tunjangan Makan",
  "Tunjangan",
  "Bonus / THR",
  "Seragam",
  "Tip / Service Charge",
  "Cuti Tahunan",
  "Mess",
  "Pelatihan",
];

const benefitLines = (v: string) =>
  v
    .split("\n")
    .map((s) => s.trim().replace(/^[-•*]\s*/, ""))
    .filter(Boolean);

/** Visible text length of editor HTML — mirrors server-side counting. */
export function plainTextLength(html: string): number {
  const withoutTags = String(html ?? "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
  return withoutTags.replace(/\s+/g, " ").trim().length;
}

export default function JobInfoStep({
  form,
  set,
  showErrors,
}: {
  form: PostForm;
  set: SetFn;
  showErrors?: boolean;
}) {
  const { t } = useLang();
  const [showMore, setShowMore] = useState(false);

  const regency = locations.find((l) => l.name === form.regency);

  // Immediate live validation: salary min must not exceed salary max.
  const salaryMinNum = form.salaryMin ? Number(form.salaryMin) : null;
  const salaryMaxNum = form.salaryMax ? Number(form.salaryMax) : null;
  const salaryRangeInvalid =
    salaryMinNum !== null && salaryMaxNum !== null && Number.isFinite(salaryMinNum) && Number.isFinite(salaryMaxNum) && salaryMaxNum < salaryMinNum;

  // Immediate live validation: title must be 3–120 chars (mirrors server rule).
  const titleLen = form.title.trim().length;
  const titleLengthInvalid = titleLen > 0 && (titleLen < TITLE_MIN || titleLen > TITLE_MAX);

  return (
    <div className="space-y-5">
      <Field label={t("job_title")} required>
        <Input
          value={form.title}
          onChange={(e) => set("title", e.target.value)}
          placeholder={t("job_title")}
          aria-invalid={titleLengthInvalid || undefined}
        />
        {titleLengthInvalid && <Err>{t("err_title_length")}</Err>}
        {showErrors && !form.title.trim() && <Err>{t("err_required")}</Err>}
        {!titleLengthInvalid && <p className="text-xs text-muted-foreground">{t("title_hint")}</p>}
      </Field>

      <ExtraTitlesField
        values={form.extraTitles}
        onChange={(next) => set("extraTitles", next)}
        label={t("extra_titles")}
        hint={t("extra_titles_hint")}
        placeholder={t("extra_titles_placeholder")}
        addLabel={t("extra_titles_add")}
        removeLabel={t("extra_titles_remove")}
        invalidText={t("err_extra_titles")}
      />

      <Field label={t("company_name")} required>
        <Input value={form.company} onChange={(e) => set("company", e.target.value)} placeholder={t("company_name")} />
        {showErrors && !form.company.trim() && <Err>{t("err_required")}</Err>}
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("job_category")} required>
          <select
            multiple
            value={form.categorySlugs}
            onChange={(e) => {
              const next = Array.from(e.target.selectedOptions, (option) => option.value);
              set("categorySlugs", next);
              set("categorySlug", next[0] ?? "");
            }}
            className="min-h-24 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/40"
            aria-label={t("job_category")}
          >
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
          <p className="text-xs text-muted-foreground">Select one or more categories.</p>
          {showErrors && form.categorySlugs.length === 0 && <Err>{t("err_select")}</Err>}
        </Field>
        <Field label={t("job_type")} required>
          <Sel value={form.type} onChange={(v) => set("type", v)} placeholder={t("job_type")}>
            {jobTypes.map((jt) => (
              <option key={jt} value={jt}>
                {jt}
              </option>
            ))}
          </Sel>
          {showErrors && !form.type && <Err>{t("err_select")}</Err>}
        </Field>
      </div>

      <Field label={t("regency")} required>
        <Sel value={form.regency} onChange={(v) => set("regency", v)} placeholder={t("regency")}>
          {locations.map((l) => (
            <option key={l.slug} value={l.name}>
              {l.name}
            </option>
          ))}
        </Sel>
        {showErrors && !form.regency && <Err>{t("err_select")}</Err>}
      </Field>

      {regency && regency.areas.length > 0 && (
        <Field label={t("area")}>
          <Sel value={form.area} onChange={(v) => set("area", v)} placeholder={t("area")} allowEmpty>
            {regency.areas.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </Sel>
        </Field>
      )}

      <Field label={t("job_description")} required>
        <RichTextEditor
          value={form.description}
          onChange={(html) => set("description", html)}
          placeholder={t("job_description")}
        />
        {showErrors && plainTextLength(form.description) < 30 && <Err>{t("err_desc_min")}</Err>}
        <p
          className={`mt-1 text-right text-xs ${
            plainTextLength(form.description) > 0 && plainTextLength(form.description) < 30
              ? "text-destructive"
              : "text-muted-foreground"
          }`}
        >
          {plainTextLength(form.description)} {t("desc_char_count")} · {t("desc_rich_note")}
        </p>
      </Field>

      {/* Optional poster image — shown on the public job page and opens in a
          lightbox. JPEG/PNG/WebP up to 5 MB (server re-validates, see lib/upload.ts). */}
      <Field label={t("job_poster")}>
        <ImageUpload
          bucket="posters"
          value={form.posterUrl}
          onChange={(url) => set("posterUrl", url)}
          maxMb={5}
          successText={t("job_poster_uploaded")}
          hint={t("job_poster_hint")}
          previewClassName="h-12 w-9 rounded border border-border object-cover"
          removeLabel={t("job_poster_remove")}
          typeErrorText={t("err_upload_type")}
          sizeErrorText={t("err_upload_size_5mb")}
        />
      </Field>

      <button
        type="button"
        onClick={() => setShowMore((v) => !v)}
        className="flex w-full items-center justify-between rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium text-foreground hover:bg-secondary"
      >
        {t("add_details")}
        <ChevronDown className={`h-4 w-4 transition-transform ${showMore ? "rotate-180" : ""}`} />
      </button>
      <p className="-mt-3 text-xs text-muted-foreground">{t("add_details_note")}</p>

      {showMore && (
        <div className="space-y-5 rounded-2xl border border-border bg-card/40 p-4">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("salary_min")}>
              <Input value={form.salaryMin} onChange={(e) => set("salaryMin", e.target.value)} inputMode="numeric" aria-invalid={salaryRangeInvalid} />
            </Field>
            <Field label={t("salary_max")}>
              <Input value={form.salaryMax} onChange={(e) => set("salaryMax", e.target.value)} inputMode="numeric" aria-invalid={salaryRangeInvalid} />
            </Field>
          </div>
          {salaryRangeInvalid && <Err>{t("err_salary_range")}</Err>}

          <div>
            <p className="mb-2 text-sm font-medium text-foreground">{t("benefit_checklist")}</p>
            <div className="flex flex-wrap gap-2">
              {BENEFIT_OPTIONS.map((opt) => {
                const on = benefitLines(form.benefits).includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      const current = benefitLines(form.benefits);
                      set(
                        "benefits",
                        on
                          ? current.filter((b) => b !== opt).join("\n")
                          : [...current, opt].join("\n")
                      );
                    }}
                    aria-pressed={on}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      on
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:bg-secondary"
                    }`}
                  >
                    {on && <span aria-hidden>✓</span>}
                    {opt}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">{t("benefit_checklist_note")}</p>
          </div>

          <Field label={t("experience_level")}>
            <Sel value={form.experience} onChange={(v) => set("experience", v)} placeholder={t("experience_level")} allowEmpty>
              {["Entry Level", "Junior", "Mid", "Senior", "Manager", "Director"].map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </Sel>
          </Field>

          <Field label={t("education_level")}>
            <Sel value={form.education} onChange={(v) => set("education", v)} placeholder={t("education_level")} allowEmpty>
              {["SMA/SMK", "Diploma", "S1", "S2", "Tidak ada syarat"].map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </Sel>
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("num_positions")}>
              <Input value={form.positions} onChange={(e) => set("positions", e.target.value)} inputMode="numeric" />
            </Field>
            <Field label={t("app_deadline")}>
              <Input type="date" value={form.deadline} onChange={(e) => set("deadline", e.target.value)} />
            </Field>
          </div>

          <Field label={t("work_mode")}>
            <Sel value={form.workMode} onChange={(v) => set("workMode", v)} placeholder={t("work_mode")}>
              <option value="onsite">{t("onsite")}</option>
              <option value="remote">{t("remote")}</option>
              <option value="hybrid">{t("hybrid")}</option>
            </Sel>
          </Field>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("responsibilities")}>
              <Textarea value={form.responsibilities} onChange={(e) => set("responsibilities", e.target.value)} rows={3} />
            </Field>
            <Field label={t("requirements")}>
              <Textarea value={form.requirements} onChange={(e) => set("requirements", e.target.value)} rows={3} />
            </Field>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("benefits")}>
              <Textarea value={form.benefits} onChange={(e) => set("benefits", e.target.value)} rows={3} />
            </Field>
            <Field label={t("skills")}>
              <Textarea value={form.skills} onChange={(e) => set("skills", e.target.value)} rows={3} />
            </Field>
          </div>

          <CheckToggle
            label={t("salary_visible")}
            checked={form.salaryVisible}
            onChange={(v) => set("salaryVisible", v)}
          />
        </div>
      )}
    </div>
  );
}