"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Save, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Sel } from "@/components/postjob/form-fields";
import { Input, Textarea } from "@/components/ui/input";
import RichTextEditor from "@/components/ui/rich-text-editor";
import { useLang } from "@/lib/i18n/context";
import { ExtraTitlesField } from "@/components/postjob/extra-titles-field";
import { parseExtraTitles } from "@/lib/job-titles";

interface Props {
  token: string;
  job: {
    id: string; title: string; description: string;
    /** Additional role titles for the same posting (migration 025). */
    extraTitles: string[];
    company: string;
    responsibilities: string[]; requirements: string[]; benefits: string[];
    skills: string[]; languages: string[];
    salaryMin: number | string; salaryMax: number | string; salaryVisible: boolean;
    experience: string; education: string; positions: number; workMode: string;
    deadline: string; area: string;
    applyWhatsapp: string; applyEmail: string; applyUrl: string;
    categoryId: string; typeId: string; typeIds?: string[]; locationId: string; locationIds?: string[];
    branches?: Array<{ regency: string; area: string }>;
    contactName: string; contactEmail: string; contactPhone: string;
  };
  categories: { id: string; slug: string; name: string }[];
  types: { id: string; name: string }[];
  locations: { id: string; slug: string; name: string; areas: string[] }[];
}

const textList = (v: string) => v.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 20);
const toLines = (a: string[]) => a.join("\n");

export default function EditJobForm({ token, job, categories, types, locations }: Props) {
  const { t, lang } = useLang();
  const router = useRouter();
  const [title, setTitle] = useState(job.title);
  const [extraTitles, setExtraTitles] = useState<string[]>(job.extraTitles ?? []);
  const [company, setCompany] = useState(job.company ?? "");
  const [description, setDescription] = useState(job.description);
  const [responsibilities, setResponsibilities] = useState(toLines(job.responsibilities));
  const [requirements, setRequirements] = useState(toLines(job.requirements));
  const [benefits, setBenefits] = useState(toLines(job.benefits));
  const [categoryId, setCategoryId] = useState(job.categoryId);
  const [typeIds, setTypeIds] = useState<string[]>(job.typeIds && job.typeIds.length > 0 ? job.typeIds : (job.typeId ? [job.typeId] : []));
  const [branches, setBranches] = useState<Array<{ locationId: string; area: string }>>(() => {
    if (job.branches && job.branches.length > 0) {
      return job.branches.map((b) => {
        const matched = locations.find((l) => l.name === b.regency || l.id === b.regency || l.slug === b.regency);
        return { locationId: matched?.id ?? b.regency, area: b.area };
      });
    }
    return job.locationId ? [{ locationId: job.locationId, area: job.area }] : [{ locationId: "", area: "" }];
  });
  const [salaryMin, setSalaryMin] = useState(String(job.salaryMin ?? ""));
  const [salaryMax, setSalaryMax] = useState(String(job.salaryMax ?? ""));
  const [applyWhatsapp, setApplyWhatsapp] = useState(job.applyWhatsapp);
  const [applyEmail, setApplyEmail] = useState(job.applyEmail);
  const [applyUrl, setApplyUrl] = useState(job.applyUrl);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const cat = categories.find((c) => c.id === categoryId);
      const typ = types.find((t) => t.id === typeIds[0]);
      const primaryBranch = branches[0];
      const primaryLoc = locations.find((l) => l.id === primaryBranch?.locationId);
      const res = await fetch(`/api/manage/${token}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          extraTitles: parseExtraTitles(extraTitles, title).titles,
          company,
          description,
          responsibilities: textList(responsibilities),
          requirements: textList(requirements),
          benefits: textList(benefits),
          skills: [],
          languages: [],
          categorySlug: cat?.slug ?? "",
          type: typ?.name ?? "",
          typeIds: typeIds.map((id) => types.find((t) => t.id === id)?.name ?? "").filter(Boolean),
          regency: primaryLoc?.name ?? "",
          area: primaryBranch?.area ?? "",
          locationIds: [...new Set(branches.map((b) => locations.find((l) => l.id === b.locationId)?.name ?? "").filter(Boolean))],
          branches: branches
            .map((b) => {
              const l = locations.find((locItem) => locItem.id === b.locationId);
              return { regency: l?.name ?? "", area: b.area };
            })
            .filter((b) => Boolean(b.regency)),
          salaryMin: salaryMin ? Number(salaryMin) : null,
          salaryMax: salaryMax ? Number(salaryMax) : null,
          salaryVisible: true,
          experience: "",
          education: "",
          positions: 1,
          workMode: "onsite",
          deadline: "",
          applyWhatsapp, applyEmail, applyUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.issues?.map((i: { code: string }) => i.code).join(", ") || json?.error || t("edit_error_generic"));
      } else {
        setDone(true);
        router.push(`/manage/job/${token}?resubmitted=true`);
      }
    } catch {
      setError(t("edit_error_offline"));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center space-y-3">
        <h3 className="font-heading text-base font-bold text-emerald-800">{t("edit_done_title")}</h3>
        <p className="text-sm text-emerald-700">{t("edit_done_body")}</p>
        <div className="pt-2">
          <Link
            href={`/manage/job/${token}`}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
          >
            {lang === "id" ? "Kembali ke Manajemen Lowongan" : "Back to Job Management"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-5 space-y-4">

      <Field label={t("job_title")} required>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <ExtraTitlesField
        values={extraTitles}
        onChange={setExtraTitles}
        label={t("extra_titles")}
        hint={t("extra_titles_hint")}
        placeholder={t("extra_titles_placeholder")}
        addLabel={t("extra_titles_add")}
        removeLabel={t("extra_titles_remove")}
        invalidText={t("err_extra_titles")}
      />
      <Field label={t("company_name")} required>
        <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder={t("company_name")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("category")} required>
          <Sel value={categoryId} onChange={(v) => setCategoryId(v)} placeholder={t("edit_choose_category")}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Sel>
        </Field>
        <Field label={t("job_type")} required>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {types.map((t) => {
              const on = typeIds.includes(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    const next = on
                      ? typeIds.filter((id) => id !== t.id)
                      : [...typeIds, t.id].slice(0, 4);
                    if (next.length === 0) return;
                    setTypeIds(next);
                  }}
                  aria-pressed={on}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${on
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:bg-secondary"}`}
                >
                  {on && <span aria-hidden>✓</span>}
                  {t.name}
                </button>
              );
            })}
          </div>
          {typeIds.length >= 4 && (
            <p className="mt-1.5 text-xs text-muted-foreground">{t("job_type_max_hint")}</p>
          )}
        </Field>
      </div>
      <Field label={t("regency")} required>
        <div className="space-y-2">
          {branches.map((b, index) => {
            const loc = locations.find((l) => l.id === b.locationId);
            return (
              <div key={`loc-${index}`} className="flex items-center gap-2">
                <Sel
                  value={b.locationId}
                  onChange={(v) => {
                    const next = [...branches];
                    next[index] = { locationId: v, area: "" };
                    setBranches(next);
                  }}
                  placeholder={t("edit_choose_regency")}
                >
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </Sel>
                {loc && loc.areas.length > 0 && (
                  <Sel
                    value={b.area}
                    onChange={(v) => {
                      const next = [...branches];
                      next[index] = { ...next[index], area: v };
                      setBranches(next);
                    }}
                    placeholder={t("edit_choose_area")}
                    allowEmpty
                  >
                    <option value="">{t("area_only_regency")}</option>
                    {loc.areas.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </Sel>
                )}
                {branches.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = branches.filter((_, i) => i !== index);
                      setBranches(next.length > 0 ? next : [{ locationId: "", area: "" }]);
                    }}
                    aria-label={t("remove_location")}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                  >
                    <span className="h-4 w-4">✕</span>
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => {
              if (branches.length >= 5) return;
              setBranches([...branches, { locationId: "", area: "" }]);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
          >
            <span className="h-3.5 w-3.5">+</span> {t("add_location")}
          </button>
        </div>
      </Field>
      <Field label={t("job_description")} required>
        <RichTextEditor value={description} onChange={setDescription} placeholder={t("edit_desc_placeholder")} minHeight={160} />
      </Field>
      <Field label={t("edit_resp_label")}>
        <Textarea value={responsibilities} onChange={(e) => setResponsibilities(e.target.value)} rows={3} />
      </Field>
      <Field label={t("edit_req_label")}>
        <Textarea value={requirements} onChange={(e) => setRequirements(e.target.value)} rows={3} />
      </Field>
      <Field label={t("edit_ben_label")}>
        <Textarea value={benefits} onChange={(e) => setBenefits(e.target.value)} rows={3} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("salary_min")}>
          <Input inputMode="numeric" value={salaryMin} onChange={(e) => setSalaryMin(e.target.value)} />
        </Field>
        <Field label={t("salary_max")}>
          <Input inputMode="numeric" value={salaryMax} onChange={(e) => setSalaryMax(e.target.value)} />
        </Field>
      </div>
      <Field label={t("whatsapp") + " — " + t("apply")}>
        <Input value={applyWhatsapp} onChange={(e) => setApplyWhatsapp(e.target.value)} placeholder="6281234567890" />
      </Field>
      <Field label={t("email") + " — " + t("apply")}>
        <Input type="email" value={applyEmail} onChange={(e) => setApplyEmail(e.target.value)} />
      </Field>
      <Field label={"URL — " + t("apply")}>
        <Input value={applyUrl} onChange={(e) => setApplyUrl(e.target.value)} placeholder="https://..." />
      </Field>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={busy} className="w-full rounded-full">
        {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
        {t("edit_submit")}
      </Button>
    </form>
  );
}
