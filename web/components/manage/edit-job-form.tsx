"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
    categoryId: string; typeId: string; locationId: string;
    contactName: string; contactEmail: string; contactPhone: string;
  };
  categories: { id: string; slug: string; name: string }[];
  types: { id: string; name: string }[];
  locations: { id: string; slug: string; name: string; areas: string[] }[];
}

const textList = (v: string) => v.split("\n").map((s) => s.trim()).filter(Boolean).slice(0, 20);
const toLines = (a: string[]) => a.join("\n");

export default function EditJobForm({ token, job, categories, types, locations }: Props) {
  const { t } = useLang();
  const router = useRouter();
  const [title, setTitle] = useState(job.title);
  const [extraTitles, setExtraTitles] = useState<string[]>(job.extraTitles ?? []);
  const [company, setCompany] = useState(job.company ?? "");
  const [description, setDescription] = useState(job.description);
  const [responsibilities, setResponsibilities] = useState(toLines(job.responsibilities));
  const [requirements, setRequirements] = useState(toLines(job.requirements));
  const [benefits, setBenefits] = useState(toLines(job.benefits));
  const [categoryId, setCategoryId] = useState(job.categoryId);
  const [typeId, setTypeId] = useState(job.typeId);
  const [locationId, setLocationId] = useState(job.locationId);
  const [area, setArea] = useState(job.area);
  const [salaryMin, setSalaryMin] = useState(String(job.salaryMin ?? ""));
  const [salaryMax, setSalaryMax] = useState(String(job.salaryMax ?? ""));
  const [applyWhatsapp, setApplyWhatsapp] = useState(job.applyWhatsapp);
  const [applyEmail, setApplyEmail] = useState(job.applyEmail);
  const [applyUrl, setApplyUrl] = useState(job.applyUrl);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const selectedLocation = locations.find((l) => l.id === locationId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const cat = categories.find((c) => c.id === categoryId);
      const typ = types.find((t) => t.id === typeId);
      const loc = locations.find((l) => l.id === locationId);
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
          regency: loc?.slug ?? "",
          area,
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
        router.refresh();
      }
    } catch {
      setError(t("edit_error_offline"));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
        <h3 className="font-heading text-sm font-bold text-emerald-800">{t("edit_done_title")}</h3>
        <p className="mt-1 text-sm text-emerald-700">{t("edit_done_body")}</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-5 space-y-4">
      <p className="text-sm text-muted-foreground">{t("edit_intro")}</p>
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
          <Sel value={typeId} onChange={(v) => setTypeId(v)} placeholder={t("edit_choose_type")}>
            {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Sel>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("regency")} required>
          <Sel value={locationId} onChange={(v) => { setLocationId(v); setArea(""); }} placeholder={t("edit_choose_regency")}>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </Sel>
        </Field>
        <Field label={t("area")}>
          <Sel value={area} onChange={(v) => setArea(v)} placeholder={t("edit_choose_area")}>
            <option value="">{t("area_only_regency")}</option>
            {selectedLocation?.areas?.map((a) => <option key={a} value={a}>{a}</option>)}
          </Sel>
        </Field>
      </div>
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
