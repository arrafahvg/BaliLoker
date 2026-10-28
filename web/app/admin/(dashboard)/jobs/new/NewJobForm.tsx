"use client";

import { useState, useActionState } from "react";
import Link from "next/link";
import { Loader2, Plus, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import RichTextEditor from "@/components/ui/rich-text-editor";
import PageHeader from "@/components/layout/page-header";
import { Field, Sel, CheckToggle } from "@/components/postjob/form-fields";
import { ImageUpload } from "@/components/postjob/image-upload";
import { ExtraTitlesField } from "@/components/postjob/extra-titles-field";
import { CategorySelector } from "@/components/postjob/category-selector";
import { parseExtraTitles } from "@/lib/job-titles";
import { createAdminJobAction, type AdminCreateJobResult } from "../../actions";

export interface CategoryOption { slug: string; name: string; }
export interface LocationOption { slug: string; name: string; areas: string[]; }
export interface PackageOption { code: string; price: number; durationDays: number; featuredDays: number; tier: string; }

interface NewJobFormProps {
  categories: CategoryOption[];
  jobTypes: string[];
  locations: LocationOption[];
  packages: PackageOption[];
}

const lines = (v: string) =>
  v.split("\n").map((s) => s.trim().replace(/^[-•*]\s*/, "")).filter(Boolean);

const WORK_MODES = ["onsite", "hybrid", "remote"];

/**
 * Admin-only job creation form that publishes immediately (bypasses payment).
 * Submits the whole job as a JSON `payload` field to createAdminJobAction, which
 * enforces requireAdmin("jobs") server-side, sanitizes content, and writes an
 * audit entry. Nothing is persisted until the server action validates + inserts.
 */
export default function NewJobForm({ categories, jobTypes, locations, packages }: NewJobFormProps) {
  const [f, setF] = useState({
    title: "", company: "", extraTitles: [] as string[], categorySlug: "", categorySlugs: [] as string[], type: "", typeIds: [] as string[], regency: "", locationIds: [] as string[], branches: [] as Array<{ regency: string; area: string }>, area: "", packageCode: "",
    salaryMin: "", salaryMax: "", salaryVisible: true, experience: "", education: "",
    workMode: "onsite", deadline: "", applyWhatsapp: "", applyEmail: "", applyUrl: "",
    description: "", responsibilities: "", requirements: "", benefits: "",
    companyLogoUrl: "", posterUrl: "",
  });
  const [state, action, pending] = useActionState<AdminCreateJobResult, FormData>(createAdminJobAction, {});

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  const selectedPkg = packages.find((p) => p.code === f.packageCode);

  const payload = {
    title: f.title,
    // Optional extra roles for the same posting (migration 025) — cleaned here so
    // the server always receives a de-duplicated, capped list.
    extraTitles: parseExtraTitles(f.extraTitles, f.title).titles,
    company: f.company,
    companyLogoUrl: f.companyLogoUrl,
    posterUrl: f.posterUrl,
    categorySlug: f.categorySlug,
    categorySlugs: f.categorySlugs,
    type: f.type,
    typeIds: f.typeIds,
    description: f.description,
    regency: f.regency,
    locationIds: f.locationIds,
    branches: f.branches,
    area: f.area,
    packageCode: f.packageCode,
    salaryMin: f.salaryMin === "" ? "" : Number(f.salaryMin),
    salaryMax: f.salaryMax === "" ? "" : Number(f.salaryMax),
    salaryVisible: f.salaryVisible,
    experience: f.experience,
    education: f.education,
    positions: 1,
    workMode: WORK_MODES.includes(f.workMode) ? f.workMode : "onsite",
    deadline: f.deadline,
    applyWhatsapp: f.applyWhatsapp,
    applyEmail: f.applyEmail,
    applyUrl: f.applyUrl,
    responsibilities: lines(f.responsibilities),
    requirements: lines(f.requirements),
    benefits: lines(f.benefits),
    skills: [],
    languages: [],
  };

  const resetAll = () => setF({
    title: "", company: "", extraTitles: [] as string[], categorySlug: "", categorySlugs: [] as string[], type: "", typeIds: [] as string[], regency: "", locationIds: [] as string[], branches: [] as Array<{ regency: string; area: string }>, area: "", packageCode: "",
    salaryMin: "", salaryMax: "", salaryVisible: true, experience: "", education: "",
    workMode: "onsite", deadline: "", applyWhatsapp: "", applyEmail: "", applyUrl: "",
    description: "", responsibilities: "", requirements: "", benefits: "",
    companyLogoUrl: "", posterUrl: "",
  });

  return (
    <>
      <PageHeader title="Create New Job" subtitle="Post immediately — bypasses payment & moderation (admin only)">
        <Link href="/admin/jobs" className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary">
          ← Back to Jobs
        </Link>
      </PageHeader>

      <div className="space-y-4">
        {state.error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{state.error}</div>
        )}
        {state.success && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            <p className="font-medium">{state.success}</p>
            <p className="mt-1 text-green-700">
              This job is now live on the public site.{" "}
              {state.slug && (
                <Link href={`/jobs/${state.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">
                  View published job <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              )}
              {" · "}<Link href="/admin/jobs" className="underline">Go to job management</Link>
            </p>
          </div>
        )}

        <Card>
          <CardContent className="pt-6">
            <form action={action} className="space-y-5">
              {/* The payload is the whole serialized job — the server action is the
                  only thing that validates/inserts it, and it requires an admin session. */}
              <input type="hidden" name="payload" value={JSON.stringify(payload)} readOnly />

              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Job title (3–120 characters)" required>
                  <Input value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Frontend Developer" />
                </Field>
                <Field label="Company name" required>
                  <Input value={f.company} onChange={(e) => set("company", e.target.value)} placeholder="e.g. PT Bali Digital" />
                </Field>
              </div>

              {/* Optional extra roles for the same posting. All titles are equal:
                  they render together on the public card and each one is searchable. */}
              <ExtraTitlesField
                values={f.extraTitles}
                onChange={(next) => set("extraTitles", next)}
                label="Additional titles / roles (optional)"
                hint="One posting can advertise several roles (max 10). They appear next to the main title on the listing card and are all searchable."
                placeholder="e.g. Waitress"
                addLabel="Add another role"
                removeLabel="Remove role"
                invalidText="Each role must be 3–120 characters (max 10 roles)."
              />

              <div className="grid gap-5 sm:grid-cols-3">
                <Field label="Categories" required>
                  <CategorySelector
                    categories={categories}
                    value={f.categorySlugs}
                    onChange={(next) => {
                      set("categorySlugs", next);
                      set("categorySlug", next[0] ?? "");
                    }}
                  />
                </Field>
                <Field label="Job type" required>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {jobTypes.map((jt) => {
                      const on = f.typeIds.includes(jt);
                      return (
                        <button
                          key={jt}
                          type="button"
                          onClick={() => {
                            const next = on
                              ? f.typeIds.filter((t) => t !== jt)
                              : [...f.typeIds, jt].slice(0, 4);
                            if (next.length === 0) return;
                            set("typeIds", next);
                            set("type", next[0]);
                          }}
                          aria-pressed={on}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${on
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground hover:bg-secondary"}`}
                        >
                          {on && <span aria-hidden>✓</span>}
                          {jt}
                        </button>
                      );
                    })}
                  </div>
                  {f.typeIds.length >= 4 && (
                    <p className="mt-1.5 text-xs text-muted-foreground">Maximum 4 job types per posting.</p>
                  )}
                </Field>
                <Field label="Work mode">
                  <Sel value={f.workMode} onChange={(v) => set("workMode", v)} placeholder="Work mode">
                    {WORK_MODES.map((w) => <option key={w} value={w}>{w}</option>)}
                  </Sel>
                </Field>
              </div>

              <Field label="Regency" required>
                <div className="space-y-2">
                  {(() => {
                    const currentBranches: Array<{ regency: string; area: string }> =
                      f.branches && f.branches.length > 0
                        ? f.branches
                        : f.locationIds && f.locationIds.length > 0
                        ? f.locationIds.map((reg, i) => ({ regency: reg, area: i === 0 ? f.area : "" }))
                        : f.regency ? [{ regency: f.regency, area: f.area }] : [{ regency: "", area: "" }];

                    const updateBranches = (next: Array<{ regency: string; area: string }>) => {
                      set("branches", next);
                      set("locationIds", next.map((b) => b.regency).filter(Boolean));
                      set("regency", next[0]?.regency ?? "");
                      set("area", next[0]?.area ?? "");
                    };

                    return (
                      <>
                        {currentBranches.map((branch, index) => {
                          const loc = locations.find((l) => l.name === branch.regency);
                          return (
                            <div key={`loc-${index}`} className="flex items-center gap-2">
                              <Sel
                                value={branch.regency}
                                onChange={(v) => {
                                  const next = [...currentBranches];
                                  next[index] = { regency: v, area: "" };
                                  updateBranches(next);
                                }}
                                placeholder="Select regency"
                              >
                                {locations.map((l) => (
                                  <option key={l.slug} value={l.name}>
                                    {l.name}
                                  </option>
                                ))}
                              </Sel>
                              {loc && loc.areas.length > 0 && (
                                <Sel
                                  value={branch.area}
                                  onChange={(v) => {
                                    const next = [...currentBranches];
                                    next[index] = { ...next[index], area: v };
                                    updateBranches(next);
                                  }}
                                  placeholder="Select area (optional)"
                                  allowEmpty
                                >
                                  <option value="">-- Regency only --</option>
                                  {loc.areas.map((a) => (
                                    <option key={a} value={a}>
                                      {a}
                                    </option>
                                  ))}
                                </Sel>
                              )}
                              {currentBranches.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = currentBranches.filter((_, i) => i !== index);
                                    updateBranches(next.length > 0 ? next : [{ regency: "", area: "" }]);
                                  }}
                                  aria-label="Remove location"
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
                            if (currentBranches.length >= 5) return;
                            updateBranches([...currentBranches, { regency: "", area: "" }]);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
                        >
                          <span className="h-3.5 w-3.5">+</span> Add location
                        </button>
                      </>
                    );
                  })()}
                </div>
              </Field>

              <div className="grid gap-5 sm:grid-cols-3">
                <Field label="Min salary (IDR)">
                  <Input type="number" min={0} value={f.salaryMin} onChange={(e) => set("salaryMin", e.target.value)} placeholder="e.g. 3000000" />
                </Field>
                <Field label="Max salary (IDR)">
                  <Input type="number" min={0} value={f.salaryMax} onChange={(e) => set("salaryMax", e.target.value)} placeholder="e.g. 5000000" />
                </Field>
                <div className="flex items-end pb-2">
                  <CheckToggle label="Show salary on listing" checked={f.salaryVisible} onChange={(v) => set("salaryVisible", v)} />
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Experience (optional)">
                  <Input value={f.experience} onChange={(e) => set("experience", e.target.value)} placeholder="e.g. 2+ years" />
                </Field>
                <Field label="Education (optional)">
                  <Input value={f.education} onChange={(e) => set("education", e.target.value)} placeholder="e.g. S1 / Diploma" />
                </Field>
              </div>

              <Field label="Job description" required>
                <RichTextEditor value={f.description} onChange={(html) => set("description", html)} placeholder="Describe the role, responsibilities and requirements..." />
              </Field>

              <div className="grid gap-5 sm:grid-cols-3">
                <Field label="Responsibilities (one per line)">
                  <Textarea value={f.responsibilities} onChange={(e) => set("responsibilities", e.target.value)} placeholder={"- Build features\n- Write tests"} />
                </Field>
                <Field label="Requirements (one per line)">
                  <Textarea value={f.requirements} onChange={(e) => set("requirements", e.target.value)} placeholder={"- React/Next.js\n- 2+ years experience"} />
                </Field>
                <Field label="Benefits (one per line)">
                  <Textarea value={f.benefits} onChange={(e) => set("benefits", e.target.value)} placeholder={"BPJS\n- THR"} />
                </Field>
              </div>

              <div className="grid gap-5 sm:grid-cols-3">
                <Field label="Apply — WhatsApp">
                  <Input value={f.applyWhatsapp} onChange={(e) => set("applyWhatsapp", e.target.value)} placeholder="+62812..." />
                </Field>
                <Field label="Apply — Email">
                  <Input type="email" value={f.applyEmail} onChange={(e) => set("applyEmail", e.target.value)} placeholder="hr@company.com" />
                </Field>
                <Field label="Apply — URL">
                  <Input value={f.applyUrl} onChange={(e) => set("applyUrl", e.target.value)} placeholder="https://..." />
                </Field>
              </div>
              <p className="text-xs text-muted-foreground">At least one apply method (WhatsApp / email / URL) is required.</p>

              {/* Optional images — same upload pipeline/buckets as the public
                  post-job wizard (`/api/upload`: logos ≤1 MB, posters ≤5 MB). */}
              <div className="grid gap-5 sm:grid-cols-2">
                <Field label="Company logo (optional)">
                  <ImageUpload
                    bucket="logos"
                    value={f.companyLogoUrl}
                    onChange={(url) => set("companyLogoUrl", url)}
                    maxMb={1}
                    successText="Logo uploaded."
                    hint="JPG, PNG, WebP, SVG or ICO · max 1 MB. Shown on the listing card and job page."
                    removeLabel="Remove logo"
                  />
                </Field>
                <Field label="Job poster (optional)">
                  <ImageUpload
                    bucket="posters"
                    value={f.posterUrl}
                    onChange={(url) => set("posterUrl", url)}
                    maxMb={5}
                    successText="Poster uploaded."
                    hint="JPG, PNG or WebP · max 5 MB. Shown on the job page; seekers can tap it to view it full size."
                    previewClassName="h-12 w-9 rounded border border-border object-cover"
                    removeLabel="Remove poster"
                  />
                </Field>
              </div>

              <Field label="Package" required>
                <Sel value={f.packageCode} onChange={(v) => set("packageCode", v)} placeholder="Select posting package">
                  {packages.map((p) => (
                    <option key={p.code} value={p.code}>
                      {p.code} — Rp {p.price.toLocaleString("id-ID")} ({p.durationDays} days{p.featuredDays > 0 ? `, ${p.featuredDays}d featured` : ""})
                    </option>
                  ))}
                </Sel>
              </Field>
              {selectedPkg && (
                <p className="text-xs text-muted-foreground">
                  Publishing now: live for {selectedPkg.durationDays} days,{" "}
                  {selectedPkg.featuredDays > 0 ? `featured for the first ${selectedPkg.featuredDays} days.` : "no featured window."}{" "}
                  No payment is charged for admin-created jobs.
                </p>
              )}

              <div className="flex items-center justify-end gap-2">
                <Button type="button" variant="outline" onClick={resetAll}>Reset</Button>
                <Button type="submit" disabled={pending}>
                  {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  {pending ? "Publishing…" : "Publish job"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
