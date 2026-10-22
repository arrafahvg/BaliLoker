"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ClipboardCheck, Check, X, PencilLine, Flag, Eye, ExternalLink } from "lucide-react";
import PageHeader from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { approveJob, rejectJob, requestChanges, flagJobAction, dismissRiskFlagAction, type ModerationResult } from "@/app/admin/(dashboard)/actions";
import { RiskFlag } from "@/lib/risk";
import { RichContent } from "@/components/ui/rich-content";

export interface AdminReviewJob {
  id: string;
  title: string;
  company: string;
  category: string;
  location: string;
  packageName: string;
  paidAt: string | null;
  paidAmount: number | null;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  description: string;
  riskFlags: RiskFlag[];
  isHighRisk: boolean;
  /** Everything below is the rest of the listing — the fields the public job
   *  page renders. The moderator reviews the same content a seeker will read. */
  slug: string;
  type: string;
  logo: string;
  posterUrl: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryVisible: boolean;
  experience: string;
  education: string;
  positions: number;
  workMode: string;
  deadline: string;
  responsibilities: string[];
  requirements: string[];
  benefits: string[];
  skills: string[];
  languages: string[];
  applyWhatsapp: string;
  applyEmail: string;
  applyUrl: string;
  applyWeb: boolean;
}

const initialResult: ModerationResult = {};

const formatIDR = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

const severityColor: Record<RiskFlag["severity"], string> = {
  LOW: "border-amber-300 bg-amber-50 text-amber-800",
  MEDIUM: "border-orange-300 bg-orange-50 text-orange-800",
  HIGH: "border-red-300 bg-red-50 text-red-800",
};

const flagLabel: Record<string, string> = {
  HIGH_SALARY: "Gaji tinggi",
  VERY_HIGH_SALARY: "Gaji sangat tinggi",
  EXCESSIVE_CAPS: "Huruf kapital berlebihan",
  SUSPICIOUS_EMAIL_DOMAIN: "Email tidak dapat dipercaya",
  DUPLICATE_TITLE: "Duplikat judul",
  REPEATED_POSTER: "Pengirim berulang",
  MANUAL_FLAG: "Flag manual admin",
};

const severityText: Record<RiskFlag["severity"], string> = {
  LOW: "Rendah",
  MEDIUM: "Sedang",
  HIGH: "Tinggi",
};

/** A labelled fact in the listing summary grid. */
function Spec({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="rounded-lg bg-secondary/50 px-3 py-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className="break-words text-sm font-semibold text-foreground">{value}</p>
    </div>
  );
}

/** A bulleted section (responsibilities / requirements / benefits / skills). */
function ListSection({ title, items }: { title: string; items: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      <ul className="mt-1 list-inside list-disc space-y-0.5 text-sm text-foreground/90">
        {items.map((item, i) => (
          <li key={i} className="break-words">{item}</li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The salary line. The moderator always sees the real amount — they have to
 * judge it (a suspiciously high salary is a risk signal) — and is told when
 * seekers will NOT see it.
 */
function salaryText(job: AdminReviewJob): string {
  if (!job.salaryMin && !job.salaryMax) return "Not specified";
  const min = job.salaryMin ? formatIDR(job.salaryMin) : "";
  const max = job.salaryMax ? formatIDR(job.salaryMax) : "";
  const range = min && max ? `${min} – ${max}` : min || max;
  return job.salaryVisible ? range : `${range} (hidden from seekers)`;
}

function ModerationForm({ job, canEditJobDetails }: { job: AdminReviewJob; canEditJobDetails: boolean }) {
  const [approveState, approveAction, approving] = useActionState(approveJob, initialResult);
  const [rejectState, rejectAction, rejecting] = useActionState(rejectJob, initialResult);
  const [changesState, changesAction, requesting] = useActionState(requestChanges, initialResult);
  const [flagState, flagAction, flagging] = useActionState(flagJobAction, initialResult);
  const busy = approving || rejecting || requesting || flagging;
  const [, dismissAction, dismissing] = useActionState(dismissRiskFlagAction, initialResult);

  return (
    <article className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-base font-bold text-foreground">{job.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{job.company} · {job.category} · {job.location}</p>
        </div>
        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">Awaiting review</span>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 rounded-lg bg-secondary/50 px-3 py-2 text-xs text-muted-foreground">
        <span>Package: {job.packageName}</span>
        {job.paidAmount != null && <span>Amount: {formatIDR(job.paidAmount)}</span>}
        {job.paidAt && <span>Paid: {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(job.paidAt))}</span>}
        {job.contactName && <span>Contact: {job.contactName}</span>}
        {job.contactPhone && <span>Tel: {job.contactPhone}</span>}
        {job.contactEmail && <span>{job.contactEmail}</span>}
      </div>

      {job.riskFlags.length > 0 && (
        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">Risk flags:</span>
            {job.riskFlags.map((flag, i) => (
              <span key={i}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium ${severityColor[flag.severity]}`}>
                {flagLabel[flag.flag] ?? flag.flag}
                <span className="text-xs opacity-60">· {severityText[flag.severity]}</span>
                {!flag.auto_detected && <span className="text-xs opacity-60">(manual)</span>}
              </span>
            ))}
          </div>
          {job.riskFlags.some((f) => f.detail) && (
            <p className="text-xs text-muted-foreground">
              {job.riskFlags.map((f) => f.detail).filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      )}

      {job.isHighRisk && (
        <div className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
          ⚠ Lowongan ini memiliki risiko tinggi. Harap tinjau dengan hati-hati sebelum menyetujui.
        </div>
      )}

      {job.description && (
        <div className="mt-3 rounded-lg border border-border bg-card/50 px-4 py-3">
          {/* Description is sanitized rich HTML at save time — render it with
              the SAME component the public job page uses, so the moderator
              sees the exact formatting a seeker will see. */}
          <RichContent html={job.description} />
        </div>
      )}

      {/* The rest of the listing — the same fields the public job page shows.
          A moderator must be able to judge the whole ad, not just its
          description, before approving it. */}
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Spec label="Job type" value={job.type} />
        <Spec label="Salary" value={salaryText(job)} />
        <Spec label="Positions" value={job.positions ? String(job.positions) : ""} />
        <Spec label="Work mode" value={job.workMode} />
        <Spec label="Experience" value={job.experience} />
        <Spec label="Education" value={job.education} />
        <Spec label="Deadline" value={job.deadline} />
        <Spec label="Category" value={job.category} />
        <Spec label="Location" value={job.location} />
      </div>

      {(job.responsibilities.length > 0 || job.requirements.length > 0 || job.benefits.length > 0 ||
        job.skills.length > 0 || job.languages.length > 0) && (
        <details className="mt-3 rounded-lg border border-border bg-card/50 px-4 py-3">
          <summary className="cursor-pointer text-sm font-semibold text-foreground">
            Listing details (responsibilities, requirements, benefits, skills)
          </summary>
          <div className="mt-3 space-y-3">
            <ListSection title="Responsibilities" items={job.responsibilities} />
            <ListSection title="Requirements" items={job.requirements} />
            <ListSection title="Benefits" items={job.benefits} />
            <ListSection title="Skills" items={job.skills} />
            <ListSection title="Languages" items={job.languages} />
          </div>
        </details>
      )}

      <div className="mt-3 rounded-lg border border-border bg-card/50 px-4 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">How to apply</p>
        <ul className="mt-1 space-y-0.5 text-sm text-foreground/90">
          {job.applyWhatsapp && <li className="break-words">WhatsApp: {job.applyWhatsapp}</li>}
          {job.applyEmail && <li className="break-words">Email: {job.applyEmail}</li>}
          {job.applyUrl && <li className="break-words">External link: {job.applyUrl}</li>}
          {job.applyWeb && <li>Apply on the website (CV upload)</li>}
          {!job.applyWhatsapp && !job.applyEmail && !job.applyUrl && !job.applyWeb && (
            <li className="text-destructive">No apply method — the job cannot be published.</li>
          )}
        </ul>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Link
          href={`/admin/jobs/${job.id}/preview`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          <Eye className="h-4 w-4" /> Preview as a seeker
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
        {canEditJobDetails && (
          <Link
            href={`/admin/jobs/${job.id}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground hover:underline"
          >
            <PencilLine className="h-4 w-4" /> Review &amp; edit details
          </Link>
        )}
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <form action={approveAction} className="flex gap-2">
          <input type="hidden" name="jobId" value={job.id} />
          <Button type="submit" disabled={busy} className="flex-1"><Check className="h-4 w-4" /> Approve & publish</Button>
        </form>
        <form action={rejectAction} className="flex gap-2">
          <input type="hidden" name="jobId" value={job.id} />
          <Input required name="reason" disabled={busy} placeholder="Rejection reason" aria-label={"Rejection reason for " + job.title} />
          <Button type="submit" disabled={busy} variant="outline" className="border-destructive text-destructive hover:bg-destructive/5"><X className="h-4 w-4" /> Reject</Button>
        </form>
      </div>

      <form action={changesAction} className="mt-2 flex gap-2">
        <input type="hidden" name="jobId" value={job.id} />
        <Input name="note" disabled={busy} placeholder="Request changes… e.g. add salary range" aria-label={"Changes request for " + job.title} />
        <Button type="submit" disabled={busy} variant="outline" className="shrink-0"><PencilLine className="h-4 w-4" /> Request changes</Button>
      </form>

      <form action={flagAction} className="mt-2 flex gap-2">
        <input type="hidden" name="jobId" value={job.id} />
        <Input name="reason" disabled={busy} placeholder="Flag reason… e.g. suspected scam, verify company" aria-label={"Flag reason for " + job.title} />
        <Button type="submit" disabled={busy} variant="outline" className="shrink-0 border-amber-300 text-amber-700 hover:bg-amber-50"><Flag className="h-4 w-4" /> Flag</Button>
      </form>

      {job.riskFlags.length > 0 && (
        <details className="mt-3">
          <summary className="cursor-pointer text-xs font-medium text-muted-foreground hover:text-foreground">
            {job.riskFlags.length} flag{job.riskFlags.length === 1 ? "" : "s"} — mark as resolved
          </summary>
          <div className="mt-2 flex flex-wrap gap-2">
            {job.riskFlags.map((flag, i) => (
              <form key={i} action={dismissAction} className="flex items-center gap-2">
                <input type="hidden" name="jobId" value={job.id} />
                <input type="hidden" name="flagIndex" value={i} />
                <Button type="submit" size="sm" variant="outline" className="border-green-300 text-green-700" disabled={dismissing}>
                  Resolve: {flagLabel[flag.flag] ?? flag.flag}
                </Button>
              </form>
            ))}
          </div>
        </details>
      )}

      {(approveState.error || rejectState.error || changesState.error || flagState.error) && (
        <p role="alert" className="mt-3 text-sm text-destructive">{approveState.error ?? rejectState.error ?? changesState.error ?? flagState.error}</p>
      )}
      {(approveState.success || rejectState.success || changesState.success || flagState.success) && (
        <p role="status" className="mt-3 text-sm text-emerald-700">{approveState.success ?? rejectState.success ?? changesState.success ?? flagState.success}</p>
      )}
    </article>
  );
}

export default function AdminView({
  pendingJobs,
  canEditJobDetails = false,
}: {
  pendingJobs: AdminReviewJob[];
  /** Whether the current admin may open the full job edit form. */
  canEditJobDetails?: boolean;
}) {
  return (
    <>
      <PageHeader title="Admin" subtitle="Moderate paid job submissions" />
      <main className="container-page py-8">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><ClipboardCheck className="h-5 w-5" /></span>
          <div><h1 className="font-heading text-lg font-bold">Moderation queue</h1><p className="text-sm text-muted-foreground">{pendingJobs.length} job{pendingJobs.length === 1 ? "" : "s"} waiting for review</p></div>
        </div>
        {pendingJobs.length === 0 ? <p className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No paid jobs are awaiting review.</p> : <div className="space-y-3">{pendingJobs.map((job) => <ModerationForm key={job.id} job={job} canEditJobDetails={canEditJobDetails} />)}</div>}
      </main>
    </>
  );
}
