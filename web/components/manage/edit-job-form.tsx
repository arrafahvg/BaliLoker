"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Sel } from "@/components/postjob/form-fields";
import { Input, Textarea } from "@/components/ui/input";
import RichTextEditor from "@/components/ui/rich-text-editor";

interface Props {
  token: string;
  job: {
    id: string; title: string; description: string;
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
  const router = useRouter();
  const [title, setTitle] = useState(job.title);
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
          company: "",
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
        setError(json?.issues?.map((i: { code: string }) => i.code).join(", ") || json?.error || "Gagal");
      } else {
        setDone(true);
        router.refresh();
      }
    } catch {
      setError("Gagal menghubungi server");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
        <h3 className="font-heading text-sm font-bold text-emerald-800">Perubahan Terkirim</h3>
        <p className="mt-1 text-sm text-emerald-700">Lowongan Anda telah dikirim ulang untuk ditinjau.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-2xl border border-border bg-card p-5 space-y-4">
      <p className="text-sm text-muted-foreground">Perbaiki sesuai permintaan di atas, lalu kirim ulang.</p>
      <Field label="Judul Lowongan" required>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Perusahaan" required>
        <Input value="" disabled placeholder="Tidak dapat diubah" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Kategori" required>
          <Sel value={categoryId} onChange={(v) => setCategoryId(v)} placeholder="Pilih kategori">
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Sel>
        </Field>
        <Field label="Tipe" required>
          <Sel value={typeId} onChange={(v) => setTypeId(v)} placeholder="Pilih tipe">
            {types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Sel>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Kabupaten" required>
          <Sel value={locationId} onChange={(v) => { setLocationId(v); setArea(""); }} placeholder="Pilih kabupaten">
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </Sel>
        </Field>
        <Field label="Area (opsional)">
          <Sel value={area} onChange={(v) => setArea(v)} placeholder="Pilih area">
            <option value="">-- Kabupaten saja --</option>
            {selectedLocation?.areas?.map((a) => <option key={a} value={a}>{a}</option>)}
          </Sel>
        </Field>
      </div>
      <Field label="Deskripsi" required>
        <RichTextEditor value={description} onChange={setDescription} placeholder="Deskripsikan lowongan…" minHeight={160} />
      </Field>
      <Field label="Tanggung Jawab (1 per baris)">
        <Textarea value={responsibilities} onChange={(e) => setResponsibilities(e.target.value)} rows={3} />
      </Field>
      <Field label="Kualifikasi (1 per baris)">
        <Textarea value={requirements} onChange={(e) => setRequirements(e.target.value)} rows={3} />
      </Field>
      <Field label="Benefit (1 per baris)">
        <Textarea value={benefits} onChange={(e) => setBenefits(e.target.value)} rows={3} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Gaji Minimum">
          <Input inputMode="numeric" value={salaryMin} onChange={(e) => setSalaryMin(e.target.value)} />
        </Field>
        <Field label="Gaji Maksimum">
          <Input inputMode="numeric" value={salaryMax} onChange={(e) => setSalaryMax(e.target.value)} />
        </Field>
      </div>
      <Field label="WhatsApp Lamar">
        <Input value={applyWhatsapp} onChange={(e) => setApplyWhatsapp(e.target.value)} placeholder="6281234567890" />
      </Field>
      <Field label="Email Lamar">
        <Input type="email" value={applyEmail} onChange={(e) => setApplyEmail(e.target.value)} />
      </Field>
      <Field label="URL Lamar">
        <Input value={applyUrl} onChange={(e) => setApplyUrl(e.target.value)} placeholder="https://..." />
      </Field>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={busy} className="w-full rounded-full">
        {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Save className="mr-1.5 h-4 w-4" />}
        Kirim Ulang untuk Ditinjau
      </Button>
    </form>
  );
}
