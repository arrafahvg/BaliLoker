import React from "react";
import { useLang } from "@/i18n/LanguageContext";
import { locations, categories, jobTypes, experienceLevels, educationLevels, workModes, packages, formatIDR } from "@/data/mockData";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export const selectCls = "w-full appearance-none rounded-lg border border-border bg-background py-2.5 pl-3 pr-9 text-sm outline-none focus:border-primary";
export const inputCls = "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary";

export function Field({ label, required, children, hint }) {
  return (
    <div>
      <Label className="mb-1.5 block text-sm font-medium text-foreground">
        {label} {required && <span className="text-destructive">*</span>}
      </Label>
      {children}
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Select({ value, onChange, options, placeholder }) {
  return (
    <div className="relative">
      <select value={value} onChange={onChange} className={selectCls}>
        <option value="">{placeholder}</option>
        {options.map((o) => (
          typeof o === "string"
            ? <option key={o} value={o}>{o}</option>
            : <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

export default function JobInfoStep({ form, set }) {
  const { t } = useLang();
  const [showOptional, setShowOptional] = React.useState(false);
  const regencyLoc = locations.find((l) => l.name === form.regency);

  return (
    <div className="space-y-5">
      <Field label={t("job_title")} required>
        <Input value={form.title} onChange={(e) => set("title", e.target.value)} placeholder={t("job_title")} className={inputCls} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("company_name")} required>
          <Input value={form.company} onChange={(e) => set("company", e.target.value)} placeholder={t("company_name")} className={inputCls} />
        </Field>
        <Field label={t("job_category")} required>
          <Select value={form.categorySlug} onChange={(e) => set("categorySlug", e.target.value)} options={categories.map((c) => ({ value: c.slug, label: c.name }))} placeholder={t("job_category")} />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("job_type")} required>
          <Select value={form.type} onChange={(e) => set("type", e.target.value)} options={jobTypes} placeholder={t("job_type")} />
        </Field>
        <Field label={t("regency")} required>
          <Select
            value={form.regency}
            onChange={(e) => { set("regency", e.target.value); set("area", ""); }}
            options={locations.map((l) => ({ value: l.name, label: l.name }))}
            placeholder={t("regency")}
          />
        </Field>
      </div>
      {form.regency && regencyLoc && (
        <Field label={t("area")}>
          <Select value={form.area} onChange={(e) => set("area", e.target.value)} options={regencyLoc.areas} placeholder={t("area")} />
        </Field>
      )}
      <Field label={t("job_description")} required>
        <Textarea value={form.description} onChange={(e) => set("description", e.target.value)} rows={5} placeholder={t("job_description")} />
      </Field>

      <button
        type="button"
        onClick={() => setShowOptional((v) => !v)}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary"
      >
        <ChevronDown className={cn("h-4 w-4 transition-transform", showOptional && "rotate-180")} />
        {t("add_details")}
      </button>
      {showOptional && (
        <div className="space-y-5 rounded-xl border border-border bg-secondary/30 p-4">
          <p className="text-xs text-muted-foreground">{t("add_details_note")}</p>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("salary_min")}>
              <Input type="number" value={form.salaryMin} onChange={(e) => set("salaryMin", e.target.value)} placeholder="0" className={inputCls} />
            </Field>
            <Field label={t("salary_max")}>
              <Input type="number" value={form.salaryMax} onChange={(e) => set("salaryMax", e.target.value)} placeholder="0" className={inputCls} />
            </Field>
          </div>
          <label className="flex items-center gap-2.5 text-sm text-foreground">
            <Checkbox checked={form.salaryVisible} onCheckedChange={(v) => set("salaryVisible", v)} />
            {t("salary_visible")}
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("experience_level")}>
              <Select value={form.experience} onChange={(e) => set("experience", e.target.value)} options={experienceLevels} placeholder={t("experience_level")} />
            </Field>
            <Field label={t("education_level")}>
              <Select value={form.education} onChange={(e) => set("education", e.target.value)} options={educationLevels} placeholder={t("education_level")} />
            </Field>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("num_positions")}>
              <Input type="number" value={form.positions} onChange={(e) => set("positions", e.target.value)} placeholder="1" className={inputCls} />
            </Field>
            <Field label={t("app_deadline")}>
              <Input type="date" value={form.deadline} onChange={(e) => set("deadline", e.target.value)} className={inputCls} />
            </Field>
          </div>
          <Field label={t("work_mode")}>
            <Select value={form.workMode} onChange={(e) => set("workMode", e.target.value)} options={workModes} placeholder={t("work_mode")} />
          </Field>
          <Field label={t("responsibilities")}>
            <Textarea value={form.responsibilities} onChange={(e) => set("responsibilities", e.target.value)} rows={3} placeholder={t("responsibilities")} />
          </Field>
          <Field label={t("requirements")}>
            <Textarea value={form.requirements} onChange={(e) => set("requirements", e.target.value)} rows={3} placeholder={t("requirements")} />
          </Field>
          <Field label={t("benefits")}>
            <Textarea value={form.benefits} onChange={(e) => set("benefits", e.target.value)} rows={2} placeholder={t("benefits")} />
          </Field>
          <Field label={`${t("skills")} (pisahkan dengan koma)`}>
            <Input value={form.skills} onChange={(e) => set("skills", e.target.value)} placeholder="React, TypeScript, ..." className={inputCls} />
          </Field>
        </div>
      )}
    </div>
  );
}