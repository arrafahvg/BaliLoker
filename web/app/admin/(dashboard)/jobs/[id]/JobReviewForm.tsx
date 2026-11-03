"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Save, Rocket, ExternalLink, AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import RichTextEditor from "@/components/ui/rich-text-editor";
import PageHeader from "@/components/layout/page-header";
import { Field, Sel, CheckToggle } from "@/components/postjob/form-fields";
import { ExtraTitlesField } from "@/components/postjob/extra-titles-field";
import { CategorySelector } from "@/components/postjob/category-selector";
import { ImageUpload } from "@/components/postjob/image-upload";
import { parseExtraTitles, TITLE_MIN } from "@/lib/job-titles";
import { saveAdminJobAction } from "../../actions";

export interface ReviewJob {
  id: string;
  slug: string;
  status: string;
  title: string;
  /** Additional role titles for the same posting (migration 025). */
  extraTitles: string[];
  company: string;
  companyLogoUrl: string;
  posterUrl: string;
  description: string;
  categorySlug: string;
  categorySlugs: string[];
  type: string;
  typeIds?: string[];
  regency: string;
  locationIds?: string[];
  branches?: Array<{ regency: string; area: string }>;
  area: string;
  packageCode: string;
  salaryMin: string;
  salaryMax: string;
  salaryVisible: boolean;
  experience: string;
  education: string;
  positions: number;
  workMode: string;
  deadline: string;
  applyWhatsapp: string;
  applyEmail: string;
  applyUrl: string;
  responsibilities: string;
  requirements: string;
  benefits: string;
  skills: string;
  languages: string;
  createdAt: string | null;
  publicationEnd: string | null;
}

interface Props {
  job: ReviewJob;
  categories: { slug: string; name: string }[];
  jobTypes: string[];
  locations: { slug: string; name: string; areas: string[] }[];
  packages: { code: string; price: number; durationDays: number; featuredDays: number; tier: string }[];
}

const WORK_MODES = ["onsite", "hybrid", "remote"];

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  PENDING_PAYMENT: "Pending Payment",
  PENDING_REVIEW: "Pending Review",
  PUBLISHED: "Published",
  REJECTED: "Rejected",
  EXPIRED: "Expired",
  REMOVED: "Removed",
};

const lines = (v: string) =>
  v.split("\n").map((s) => s.trim().replace(/^[-•*]\s*/, "")).filter(Boolean);

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "—";

/**
 * Review + edit form for one job (`/admin/jobs/[id]`).
 *
 * The form submits the whole job as a JSON payload to `saveAdminJobAction`, which
 * re-validates server-side (same boundary as /admin/jobs/new): "Save draft" keeps
 * the job a draft, "Save & publish" stamps the publication window from the
 * selected package. Non-draft jobs render read-only.
 *
 * It is also the escape hatch for a job awaiting review: a moderator can fix
 * the description (or any other field) in the SAME rich editor the employer
 * used, save it — the job stays in the moderation queue — and then approve it
 * from the queue.
 */
export default function JobReviewForm({ job, categories, jobTypes, locations, packages }: Props) {
  const router = useRouter();
  const editable = true;
  /** A job that is waiting for review — the moderator may correct it here. */
  const pendingReview = job.status === "PENDING_REVIEW";

  const [f, setF] = useState({
    title: job.title,
    extraTitles: job.extraTitles ?? [],
    company: job.company,
    companyLogoUrl: job.companyLogoUrl,
    posterUrl: job.posterUrl,
    categorySlug: job.categorySlug,
    categorySlugs: job.categorySlugs,
    type: job.type,
    typeIds: job.typeIds && job.typeIds.length > 0 ? job.typeIds : [job.type],
    regency: job.regency,
    locationIds: job.locationIds && job.locationIds.length > 0 ? job.locationIds : [job.regency],
    branches: job.branches && job.branches.length > 0 ? job.branches : [{ regency: job.regency, area: job.area }],
    area: job.area,
    packageCode: job.packageCode,
    salaryMin: job.salaryMin,
    salaryMax: job.salaryMax,
    salaryVisible: job.salaryVisible,
    experience: job.experience,
    education: job.education,
    positions: String(job.positions ?? 1),
    workMode: job.workMode,
    deadline: job.deadline,
    applyWhatsapp: job.applyWhatsapp,
    applyEmail: job.applyEmail,
    applyUrl: job.applyUrl,
    description: job.description,
    responsibilities: job.responsibilities,
    requirements: job.requirements,
    benefits: job.benefits,
    skills: job.skills,
    languages: job.languages,
  });
  const [busy, setBusy] = useState<"save" | "publish" | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [liveSlug, setLiveSlug] = useState<string | null>(job.status === "PUBLISHED" ? job.slug : null);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  const selectedPkg = packages.find((p) => p.code === f.packageCode);

  // Live "what still blocks publishing" list — mirrors the server's required
  // fields so the admin can see exactly what an imported row is missing.
  const missing: string[] = [];
  if (f.title.trim().length < TITLE_MIN) missing.push("Title (3–120 characters)");
  if (!f.company.trim()) missing.push("Company name");
  if (f.description.replace(/<[^>]*>/g, "").trim().length < 30) missing.push("Description (at least 30 characters)");
  if (!f.categorySlug) missing.push("Category");
  if (f.typeIds.length === 0) missing.push("Job type");
  if (f.locationIds.length === 0) missing.push("Regency");
  if (!f.packageCode) missing.push("Package");
  if (!f.applyWhatsapp.trim() && !f.applyEmail.trim() && !f.applyUrl.trim()) {
    missing.push("At least one apply method (WhatsApp, email or URL)");
  }

  async function submit(publish: boolean) {
    if (publish && !confirm("Publish this job now? It goes live on the public site immediately.")) return;
    setError("");
    setBusy(publish ? "publish" : "save");
    try {
      const payload = {
        title: f.title,
        extraTitles: parseExtraTitles(f.extraTitles, f.title).titles,
        company: f.company,
        companyLogoUrl: f.companyLogoUrl,
        posterUrl: f.posterUrl,
        description: f.description,
        categorySlug: f.categorySlug,
        categorySlugs: f.categorySlugs,
        type: f.type,
        typeIds: f.typeIds,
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
        positions: Number(f.positions) || 1,
        workMode: WORK_MODES.includes(f.workMode) ? f.workMode : "onsite",
        deadline: f.deadline,
        applyWhatsapp: f.applyWhatsapp,
        applyEmail: f.applyEmail,
        applyUrl: f.applyUrl,
        responsibilities: lines(f.responsibilities),
        requirements: lines(f.requirements),
        benefits: lines(f.benefits),
        skills: lines(f.skills),
        languages: lines(f.languages),
      };
      const res = await saveAdminJobAction(job.id, payload, publish);
      if (res.error) {
        setError(res.error);
      } else {
        setSuccess(res.success ?? "Saved.");
        if (res.slug) setLiveSlug(res.slug);
        router.refresh();
      }
    } catch {
      setError("Something went wrong while saving. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageHeader
        title={pendingReview ? "Review job" : job.status === "DRAFT" ? "Review draft job" : "Edit job"}
        subtitle={`${job.title} — ${job.company}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {pendingReview ? (
            <>
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary"
              >
                ← Back to moderation queue
              </Link>
              <Link
                href={`/admin/jobs/${job.id}/preview`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary"
              >
                Preview as a seeker <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </>
          ) : (
            <Link
              href="/admin/jobs?status=DRAFT"
              className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary"
            >
              ← Back to drafts
            </Link>
          )}
          <Link
            href="/admin/jobs"
            className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary"
          >
            All jobs
          </Link>
        </div>
      </PageHeader>

      <main className="container-page py-8 space-y-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-border bg-card p-4 text-sm">
          <span>
            Status: <span className="font-semibold">{STATUS_LABELS[job.status] ?? job.status}</span>
          </span>
          <span className="text-muted-foreground">Slug: {job.slug}</span>
          <span className="text-muted-foreground">Created: {formatDate(job.createdAt)}</span>
          <span className="text-muted-foreground">Live until: {formatDate(job.publicationEnd)}</span>
          {liveSlug && (
            <Link
              href={`/jobs/${liveSlug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-primary underline"
            >
              Public page <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {pendingReview && (
          <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm text-sky-900">
            This job is waiting for review. You can correct any field here (the description uses the same rich-text
            editor as the posting form) and save — the job stays in the moderation queue, where you can approve it
            afterwards.
          </div>
        )}

        {!editable && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            This job is {STATUS_LABELS[job.status] ?? job.status} — reviewing and publishing from this page only
            applies to drafts, so the form below is read-only.
          </div>
        )}

        {editable && missing.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <p className="flex items-center gap-1.5 font-medium">
              <AlertTriangle className="h-4 w-4" /> Still missing before this job can be published
            </p>
            <ul className="mt-1 list-inside list-disc">
              {missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}

        {error && <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        {success && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
            <p className="flex items-center gap-1.5 font-medium">
              <CheckCircle2 className="h-4 w-4" /> {success}
            </p>
            <p className="mt-1 text-green-700">
              {liveSlug && (
                <Link href={`/jobs/${liveSlug}`} target="_blank" rel="noopener noreferrer" className="underline">
                  View on the public site
                </Link>
              )}
              {" · "}
              <Link href="/admin/jobs" className="underline">
                Back to job management
              </Link>
            </p>
          </div>
        )}

        <Card>
          <CardContent className="pt-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submit(false);
              }}
              className="space-y-5"
            >
              <fieldset disabled={!editable || busy !== null} className="space-y-5">
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Job title (3–120 characters)" required>
                    <Input value={f.title} onChange={(e) => set("title", e.target.value)} />
                  </Field>
                  <Field label="Company name" required>
                    <Input value={f.company} onChange={(e) => set("company", e.target.value)} />
                  </Field>
                </div>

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
                      hint="JPG, PNG or WebP · max 5 MB. Shown on the job page."
                      previewClassName="h-12 w-9 rounded border border-border object-cover"
                      removeLabel="Remove poster"
                    />
                  </Field>
                </div>

                <ExtraTitlesField
                  values={f.extraTitles}
                  onChange={(next) => set("extraTitles", next)}
                  label="Additional titles / roles (optional)"
                  hint="One posting can advertise several roles (max 5). They appear next to the main title on the listing card and are all searchable."
                  placeholder="e.g. Waitress"
                  addLabel="Add another role"
                  removeLabel="Remove role"
                  invalidText="Each role must be 3–120 characters (max 5 roles)."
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
                       })}</div>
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
                        set("locationIds", [...new Set(next.map((b) => b.regency).filter(Boolean))]);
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
                    <Input
                      type="number"
                      min={0}
                      value={f.salaryMin}
                      onChange={(e) => set("salaryMin", e.target.value)}
                    />
                  </Field>
                  <Field label="Max salary (IDR)">
                    <Input
                      type="number"
                      min={0}
                      value={f.salaryMax}
                      onChange={(e) => set("salaryMax", e.target.value)}
                    />
                  </Field>
                  <div className="flex items-end pb-2">
                    <CheckToggle
                      label="Show salary on listing"
                      checked={f.salaryVisible}
                      onChange={(v) => set("salaryVisible", v)}
                    />
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-3">
                  <Field label="Experience">
                    <Input value={f.experience} onChange={(e) => set("experience", e.target.value)} />
                  </Field>
                  <Field label="Education">
                    <Input value={f.education} onChange={(e) => set("education", e.target.value)} />
                  </Field>
                  <Field label="Openings (positions)">
                    <Input
                      type="number"
                      min={1}
                      max={99}
                      value={f.positions}
                      onChange={(e) => set("positions", e.target.value)}
                    />
                  </Field>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Application deadline">
                    <Input type="date" value={f.deadline} onChange={(e) => set("deadline", e.target.value)} />
                  </Field>
                  <Field label="Package" required>
                    <Sel value={f.packageCode} onChange={(v) => set("packageCode", v)} placeholder="Select posting package">
                      {packages.map((p) => (
                        <option key={p.code} value={p.code}>
                          {p.code} — Rp {p.price.toLocaleString("id-ID")} ({p.durationDays} days
                          {p.featuredDays > 0 ? `, ${p.featuredDays}d featured` : ""})
                        </option>
                      ))}
                    </Sel>
                  </Field>
                </div>
                {selectedPkg && (
                  <p className="text-xs text-muted-foreground">
                    Publishing now: live for {selectedPkg.durationDays} days,{" "}
                    {selectedPkg.featuredDays > 0
                      ? `featured for the first ${selectedPkg.featuredDays} days.`
                      : "no featured window."}{" "}
                    No payment is charged for admin-imported jobs.
                  </p>
                )}

                <Field label="Job description" required>
                  {/* A <fieldset disabled> cannot disable a contentEditable div,
                      so block interaction explicitly for non-draft jobs. */}
                  <div className={editable ? "" : "pointer-events-none opacity-70"}>
                    <RichTextEditor
                      value={f.description}
                      onChange={(html) => set("description", html)}
                      placeholder="Describe the role, responsibilities and requirements..."
                    />
                  </div>
                </Field>

                <div className="grid gap-5 sm:grid-cols-3">
                  <Field label="Responsibilities (one per line)">
                    <Textarea
                      rows={4}
                      value={f.responsibilities}
                      onChange={(e) => set("responsibilities", e.target.value)}
                    />
                  </Field>
                  <Field label="Requirements (one per line)">
                    <Textarea rows={4} value={f.requirements} onChange={(e) => set("requirements", e.target.value)} />
                  </Field>
                  <Field label="Benefits (one per line)">
                    <Textarea rows={4} value={f.benefits} onChange={(e) => set("benefits", e.target.value)} />
                  </Field>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Skills (one per line)">
                    <Textarea rows={3} value={f.skills} onChange={(e) => set("skills", e.target.value)} />
                  </Field>
                  <Field label="Languages (one per line)">
                    <Textarea rows={3} value={f.languages} onChange={(e) => set("languages", e.target.value)} />
                  </Field>
                </div>

                <div className="grid gap-5 sm:grid-cols-3">
                  <Field label="Apply — WhatsApp">
                    <Input value={f.applyWhatsapp} onChange={(e) => set("applyWhatsapp", e.target.value)} />
                  </Field>
                  <Field label="Apply — Email">
                    <Input type="email" value={f.applyEmail} onChange={(e) => set("applyEmail", e.target.value)} />
                  </Field>
                  <Field label="Apply — URL">
                    <Input value={f.applyUrl} onChange={(e) => set("applyUrl", e.target.value)} placeholder="https://..." />
                  </Field>
                </div>
                <p className="text-xs text-muted-foreground">
                  At least one apply method (WhatsApp / email / URL) is required before publishing. All changes are
                  re-validated on the server.
                </p>
              </fieldset>

              <div className="flex flex-wrap items-center justify-end gap-2">
                {editable ? (
                  <>
                    <Button type="button" variant="outline" onClick={() => void submit(false)} disabled={busy !== null}>
                      {busy === "save" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Save className="h-4 w-4" />
                      )}
                      {busy === "save" ? "Saving…" : job.status === "DRAFT" ? "Save draft" : "Save changes"}
                    </Button>
                     <Button type="button" onClick={() => void submit(true)} disabled={busy !== null || job.status !== "DRAFT"}>
                      {busy === "publish" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Rocket className="h-4 w-4" />
                      )}
                      {busy === "publish" ? "Publishing…" : "Save & publish"}
                    </Button>
                  </>
                ) : (
                  <Link
                    href="/admin/jobs"
                    className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary"
                  >
                    Back to job management
                  </Link>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
    </>
  );
}
