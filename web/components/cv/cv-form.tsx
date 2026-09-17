"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  CV_LANGUAGE_LEVELS,
  CV_LIMITS,
  newId,
  type CvData,
  type CvEducation,
  type CvExperience,
  type CvLanguageItem,
  type CvLanguageLevel,
  type CvSectionKey,
  type CvSkill,
  type CvSkillLevel,
} from "@/lib/cv/resume";
import CvPhotoField from "./cv-photo-field";

/**
 * CV editor form.
 *
 * One state owner only: the parent (`cv-editor-view`) holds `CvData` and this
 * module renders inputs that emit a complete next `CvData`. That guarantees the
 * form, the live preview and the printed document always agree.
 *
 * List rows are addressed by their stable `id`, never by array index, so
 * reordering while typing can never move another row's text.
 */

export interface CvFormProps {
  data: CvData;
  onChange: (next: CvData) => void;
  section: CvSectionKey;
  /** Needed by the optional photo upload; the token is the CV's credential. */
  token: string;
}

/** Moves a row within a list, clamped so the ends are no-ops. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    // min-w-0: without it a grid/flex item refuses to shrink below the
    // intrinsic width of an <input> (~177px), which is what pushed the two-column
    // rows past a 360px phone screen and clipped the second field.
    <div className={cn("min-w-0", className)}>
      <Label>{label}</Label>
      {children}
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** Up / down / remove controls shared by every list row. */
function RowToolbar({
  index,
  total,
  onMove,
  onRemove,
}: {
  index: number;
  total: number;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const { t } = useLang();
  const base =
    "inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground disabled:opacity-30";
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        aria-label={t("cv_move_up")}
        disabled={index === 0}
        onClick={() => onMove(index - 1)}
        className={base}
      >
        <ArrowUp className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label={t("cv_move_down")}
        disabled={index === total - 1}
        onClick={() => onMove(index + 1)}
        className={base}
      >
        <ArrowDown className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label={t("cv_remove")}
        onClick={onRemove}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-destructive hover:bg-destructive/10"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

function AddRowButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={onClick} disabled={disabled} className="rounded-full">
      <Plus className="h-4 w-4" />
      {label}
    </Button>
  );
}

function EmptyHint({ text }: { text: string }) {
  return (
    <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
      {text}
    </p>
  );
}

function BasicsForm({ data, onChange, token }: { data: CvData; onChange: (n: CvData) => void; token: string }) {
  const { t } = useLang();
  const b = data.basics;
  const patch = (partial: Partial<CvData["basics"]>) => onChange({ ...data, basics: { ...b, ...partial } });

  return (
    <div className="space-y-4">
      <Field label={t("cv_basics_fullname")}>
        <Input
          value={b.fullName}
          maxLength={CV_LIMITS.fullName}
          autoComplete="name"
          onChange={(e) => patch({ fullName: e.target.value })}
          placeholder="Ni Made Ayu Lestari"
        />
      </Field>
      <Field label={t("cv_basics_headline")}>
        <Input
          value={b.headline}
          maxLength={CV_LIMITS.headline}
          onChange={(e) => patch({ headline: e.target.value })}
          placeholder="Waitress / Food & Beverage Service"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("cv_basics_email")}>
          <Input
            type="email"
            value={b.email}
            maxLength={CV_LIMITS.email}
            autoComplete="email"
            onChange={(e) => patch({ email: e.target.value })}
            placeholder="nama@email.com"
          />
        </Field>
        <Field label={t("cv_basics_phone")}>
          <Input
            type="tel"
            value={b.phone}
            maxLength={CV_LIMITS.phone}
            autoComplete="tel"
            onChange={(e) => patch({ phone: e.target.value })}
            placeholder="+62 812 3456 7890"
          />
        </Field>
        <Field label={t("cv_basics_city")}>
          <Input
            value={b.city}
            maxLength={CV_LIMITS.city}
            onChange={(e) => patch({ city: e.target.value })}
            placeholder="Denpasar, Bali"
          />
        </Field>
        <Field label={t("cv_basics_website")}>
          <Input
            value={b.website}
            maxLength={CV_LIMITS.website}
            onChange={(e) => patch({ website: e.target.value })}
            placeholder="linkedin.com/in/nama"
          />
        </Field>
      </div>
      <Field label={t("cv_basics_summary")} hint={t("cv_summary_hint")}>
        <Textarea
          value={b.summary}
          rows={5}
          maxLength={CV_LIMITS.summary}
          onChange={(e) => patch({ summary: e.target.value })}
        />
      </Field>

      {/* Optional: appears in the top-right corner of the CV. */}
      <CvPhotoField token={token} photo={b.photo} onChange={(photo) => patch({ photo })} />
    </div>
  );
}

function ExperienceForm({ data, onChange }: { data: CvData; onChange: (n: CvData) => void }) {
  const { t } = useLang();
  const rows = data.experience;
  const setRows = (next: CvExperience[]) => onChange({ ...data, experience: next });
  const patchRow = (id: string, partial: Partial<CvExperience>) =>
    setRows(rows.map((r) => (r.id === id ? { ...r, ...partial } : r)));

  const addRow = () =>
    setRows([
      ...rows,
      { id: newId(), role: "", company: "", location: "", start: "", end: "", current: false, bullets: [] },
    ]);

  if (!rows.length) {
    return (
      <div className="space-y-4">
        <EmptyHint text={t("cv_exp_empty")} />
        <AddRowButton label={t("cv_exp_add")} onClick={addRow} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {rows.map((row, index) => (
        <div key={row.id} className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">
              {t("cv_exp_role")} #{index + 1}
            </p>
            <RowToolbar
              index={index}
              total={rows.length}
              onMove={(to) => setRows(moveItem(rows, index, to))}
              onRemove={() => setRows(rows.filter((r) => r.id !== row.id))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("cv_exp_role")}>
              <Input
                value={row.role}
                maxLength={CV_LIMITS.role}
                onChange={(e) => patchRow(row.id, { role: e.target.value })}
                placeholder="Waitress"
              />
            </Field>
            <Field label={t("cv_exp_company")}>
              <Input
                value={row.company}
                maxLength={CV_LIMITS.company}
                onChange={(e) => patchRow(row.id, { company: e.target.value })}
                placeholder="Finns Beach Club"
              />
            </Field>
            <Field label={t("cv_exp_location")}>
              <Input
                value={row.location}
                maxLength={CV_LIMITS.location}
                onChange={(e) => patchRow(row.id, { location: e.target.value })}
                placeholder="Canggu"
              />
            </Field>
            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Field label={t("cv_exp_start")}>
                <Input
                  value={row.start}
                  maxLength={CV_LIMITS.period}
                  onChange={(e) => patchRow(row.id, { start: e.target.value })}
                  placeholder="Feb 2023"
                />
              </Field>
              <Field label={t("cv_exp_end")}>
                <Input
                  value={row.end}
                  maxLength={CV_LIMITS.period}
                  disabled={row.current}
                  onChange={(e) => patchRow(row.id, { end: e.target.value })}
                  placeholder="Jan 2024"
                />
              </Field>
            </div>
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={row.current}
              onChange={(e) => patchRow(row.id, { current: e.target.checked })}
              className="h-4 w-4 rounded border-input"
            />
            {t("cv_exp_current")}
          </label>
          <div className="mt-3">
            <Field label={t("cv_exp_bullets")}>
              <BulletsEditor
                key={row.id}
                initial={row.bullets}
                onCommit={(bullets) => patchRow(row.id, { bullets })}
                placeholder={"Melayani 30-40 tamu per shift\nMenangani pembayaran dan split bill"}
              />
            </Field>
          </div>
        </div>
      ))}
      <AddRowButton label={t("cv_exp_add")} onClick={addRow} disabled={rows.length >= CV_LIMITS.experience} />
    </div>
  );
}

/** Native select styled to match `Input` (the project ships no Select primitive). */
function NativeSelect({
  value,
  onValueChange,
  options,
  label,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: { value: string; label: string }[];
  label: string;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onValueChange(e.target.value)}
      className="min-w-0 flex h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/40"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function EducationForm({ data, onChange }: { data: CvData; onChange: (n: CvData) => void }) {
  const { t } = useLang();
  const rows = data.education;
  const setRows = (next: CvEducation[]) => onChange({ ...data, education: next });
  const patchRow = (id: string, partial: Partial<CvEducation>) =>
    setRows(rows.map((r) => (r.id === id ? { ...r, ...partial } : r)));

  const addRow = () =>
    setRows([...rows, { id: newId(), degree: "", school: "", location: "", start: "", end: "", notes: "" }]);

  if (!rows.length) {
    return (
      <div className="space-y-4">
        <EmptyHint text={t("cv_edu_empty")} />
        <AddRowButton label={t("cv_edu_add")} onClick={addRow} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {rows.map((row, index) => (
        <div key={row.id} className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">
              {t("cv_edu_degree")} #{index + 1}
            </p>
            <RowToolbar
              index={index}
              total={rows.length}
              onMove={(to) => setRows(moveItem(rows, index, to))}
              onRemove={() => setRows(rows.filter((r) => r.id !== row.id))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("cv_edu_degree")}>
              <Input
                value={row.degree}
                maxLength={CV_LIMITS.degree}
                onChange={(e) => patchRow(row.id, { degree: e.target.value })}
                placeholder="SMK Perhotelan"
              />
            </Field>
            <Field label={t("cv_edu_school")}>
              <Input
                value={row.school}
                maxLength={CV_LIMITS.school}
                onChange={(e) => patchRow(row.id, { school: e.target.value })}
                placeholder="SMK Negeri 3 Denpasar"
              />
            </Field>
            <Field label={t("cv_exp_location")}>
              <Input
                value={row.location}
                maxLength={CV_LIMITS.location}
                onChange={(e) => patchRow(row.id, { location: e.target.value })}
                placeholder="Denpasar"
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={t("cv_exp_start")}>
                <Input
                  value={row.start}
                  maxLength={CV_LIMITS.period}
                  onChange={(e) => patchRow(row.id, { start: e.target.value })}
                  placeholder="2018"
                />
              </Field>
              <Field label={t("cv_exp_end")}>
                <Input
                  value={row.end}
                  maxLength={CV_LIMITS.period}
                  onChange={(e) => patchRow(row.id, { end: e.target.value })}
                  placeholder="2021"
                />
              </Field>
            </div>
          </div>
          <div className="mt-3">
            <Field label={t("cv_edu_notes")}>
              <Input
                value={row.notes}
                maxLength={CV_LIMITS.notes}
                onChange={(e) => patchRow(row.id, { notes: e.target.value })}
                placeholder="Jurusan Tata Boga"
              />
            </Field>
          </div>
        </div>
      ))}
      <AddRowButton label={t("cv_edu_add")} onClick={addRow} disabled={rows.length >= CV_LIMITS.education} />
    </div>
  );
}

function SkillsForm({ data, onChange }: { data: CvData; onChange: (n: CvData) => void }) {
  const { t } = useLang();
  const rows = data.skills;
  const setRows = (next: CvSkill[]) => onChange({ ...data, skills: next });
  const patchRow = (id: string, partial: Partial<CvSkill>) =>
    setRows(rows.map((r) => (r.id === id ? { ...r, ...partial } : r)));

  const addRow = () => setRows([...rows, { id: newId(), name: "", level: 0 }]);

  const levelOptions = [
    { value: "0", label: "—" },
    { value: "1", label: "1 / 5" },
    { value: "2", label: "2 / 5" },
    { value: "3", label: "3 / 5" },
    { value: "4", label: "4 / 5" },
    { value: "5", label: "5 / 5" },
  ];

  return (
    <div className="space-y-4">
      {!rows.length ? <EmptyHint text={t("cv_skill_empty")} /> : null}
      {rows.map((row, index) => (
        <div key={row.id} className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">
              {t("cv_skill_name")} #{index + 1}
            </p>
            <RowToolbar
              index={index}
              total={rows.length}
              onMove={(to) => setRows(moveItem(rows, index, to))}
              onRemove={() => setRows(rows.filter((r) => r.id !== row.id))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("cv_skill_name")}>
              <Input
                value={row.name}
                maxLength={CV_LIMITS.skillName}
                onChange={(e) => patchRow(row.id, { name: e.target.value })}
                placeholder="Pelayanan Tamu"
              />
            </Field>
            <Field label={t("cv_skill_level")}>
              <NativeSelect
                label={t("cv_skill_level")}
                value={String(row.level)}
                onValueChange={(v) => patchRow(row.id, { level: Number(v) as CvSkillLevel })}
                options={levelOptions}
              />
            </Field>
          </div>
        </div>
      ))}
      <AddRowButton label={t("cv_skill_add")} onClick={addRow} disabled={rows.length >= CV_LIMITS.skills} />
    </div>
  );
}

function LanguagesForm({ data, onChange }: { data: CvData; onChange: (n: CvData) => void }) {
  const { t } = useLang();
  const rows = data.languages;
  const setRows = (next: CvLanguageItem[]) => onChange({ ...data, languages: next });
  const patchRow = (id: string, partial: Partial<CvLanguageItem>) =>
    setRows(rows.map((r) => (r.id === id ? { ...r, ...partial } : r)));

  const addRow = () => setRows([...rows, { id: newId(), name: "", level: "intermediate" as CvLanguageLevel }]);

  const levelLabels: Record<CvLanguageLevel, string> = {
    basic: t("cv_level_basic"),
    intermediate: t("cv_level_intermediate"),
    fluent: t("cv_level_fluent"),
    native: t("cv_level_native"),
  };
  const levelOptions = CV_LANGUAGE_LEVELS.map((lvl) => ({ value: lvl, label: levelLabels[lvl] }));

  return (
    <div className="space-y-4">
      {!rows.length ? <EmptyHint text={t("cv_lang_empty")} /> : null}
      {rows.map((row, index) => (
        <div key={row.id} className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">
              {t("cv_lang_name")} #{index + 1}
            </p>
            <RowToolbar
              index={index}
              total={rows.length}
              onMove={(to) => setRows(moveItem(rows, index, to))}
              onRemove={() => setRows(rows.filter((r) => r.id !== row.id))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("cv_lang_name")}>
              <Input
                value={row.name}
                maxLength={CV_LIMITS.languageName}
                onChange={(e) => patchRow(row.id, { name: e.target.value })}
                placeholder="Bahasa Inggris"
              />
            </Field>
            <Field label={t("cv_lang_level")}>
              <NativeSelect
                label={t("cv_lang_level")}
                value={row.level}
                onValueChange={(v) => patchRow(row.id, { level: v as CvLanguageLevel })}
                options={levelOptions}
              />
            </Field>
          </div>
        </div>
      ))}
      <AddRowButton label={t("cv_lang_add")} onClick={addRow} disabled={rows.length >= CV_LIMITS.languages} />
    </div>
  );
}

function CertificationsForm({ data, onChange }: { data: CvData; onChange: (n: CvData) => void }) {
  const { t } = useLang();
  type Row = CvData["certifications"][number];
  const rows = data.certifications;
  const setRows = (next: Row[]) => onChange({ ...data, certifications: next });
  const patchRow = (id: string, partial: Partial<Row>) =>
    setRows(rows.map((r) => (r.id === id ? { ...r, ...partial } : r)));

  const addRow = () => setRows([...rows, { id: newId(), name: "", issuer: "", year: "" }]);

  return (
    <div className="space-y-4">
      {!rows.length ? <EmptyHint text={t("cv_cert_empty")} /> : null}
      {rows.map((row, index) => (
        <div key={row.id} className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">
              {t("cv_cert_name")} #{index + 1}
            </p>
            <RowToolbar
              index={index}
              total={rows.length}
              onMove={(to) => setRows(moveItem(rows, index, to))}
              onRemove={() => setRows(rows.filter((r) => r.id !== row.id))}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t("cv_cert_name")} className="sm:col-span-2">
              <Input
                value={row.name}
                maxLength={CV_LIMITS.certName}
                onChange={(e) => patchRow(row.id, { name: e.target.value })}
                placeholder="Sertifikat Hygiene & Sanitasi"
              />
            </Field>
            <Field label={t("cv_cert_year")}>
              <Input
                value={row.year}
                maxLength={CV_LIMITS.certYear}
                onChange={(e) => patchRow(row.id, { year: e.target.value })}
                placeholder="2023"
              />
            </Field>
            <Field label={t("cv_cert_issuer")} className="sm:col-span-3">
              <Input
                value={row.issuer}
                maxLength={CV_LIMITS.certIssuer}
                onChange={(e) => patchRow(row.id, { issuer: e.target.value })}
                placeholder="Dinas Kesehatan"
              />
            </Field>
          </div>
        </div>
      ))}
      <AddRowButton label={t("cv_cert_add")} onClick={addRow} disabled={rows.length >= CV_LIMITS.certifications} />
    </div>
  );
}

/** Section router — one form component per CV section. */
export function CvForm({ data, onChange, section, token }: CvFormProps) {
  switch (section) {
    case "summary":
      return <BasicsForm data={data} onChange={onChange} token={token} />;
    case "experience":
      return <ExperienceForm data={data} onChange={onChange} />;
    case "education":
      return <EducationForm data={data} onChange={onChange} />;
    case "skills":
      return <SkillsForm data={data} onChange={onChange} />;
    case "languages":
      return <LanguagesForm data={data} onChange={onChange} />;
    case "certifications":
      return <CertificationsForm data={data} onChange={onChange} />;
    default:
      return null;
  }
}
/**
 * Multi-line bullet editor.
 *
 * The textarea is the source of truth WHILE TYPING; the parsed array is
 * committed 600ms after typing stops. Parsing on every keystroke and feeding the
 * result back would swallow the newline the moment someone presses Enter (the
 * classic "can only type one line" bug), so the local text is never overwritten
 * by the model.
 */
function BulletsEditor({
  initial,
  onCommit,
  placeholder,
}: {
  initial: string[];
  onCommit: (bullets: string[]) => void;
  placeholder: string;
}) {
  const [text, setText] = useState(initial.join("\n"));
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;
  const firstRun = useRef(true);

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const timer = setTimeout(() => {
      const parsed = text
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, CV_LIMITS.bulletsPerJob);
      commitRef.current(parsed);
    }, 600);
    return () => clearTimeout(timer);
  }, [text]);

  return (
    <Textarea
      value={text}
      onChange={(e) => setText(e.target.value)}
      rows={4}
      placeholder={placeholder}
      maxLength={CV_LIMITS.bullet * CV_LIMITS.bulletsPerJob + 40}
    />
  );
}