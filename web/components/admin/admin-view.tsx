"use client";

import { useActionState } from "react";
import { ClipboardCheck, Check, X, PencilLine } from "lucide-react";
import PageHeader from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { approveJob, rejectJob, requestChanges, type ModerationResult } from "@/app/admin/(dashboard)/actions";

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
}

const initialResult: ModerationResult = {};

const formatIDR = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

function ModerationForm({ job }: { job: AdminReviewJob }) {
  const [approveState, approveAction, approving] = useActionState(approveJob, initialResult);
  const [rejectState, rejectAction, rejecting] = useActionState(rejectJob, initialResult);
  const [changesState, changesAction, requesting] = useActionState(requestChanges, initialResult);
  const busy = approving || rejecting || requesting;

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

      {job.description && (
        <p className="mt-3 rounded-lg border border-border bg-card/50 px-3 py-2 text-sm text-muted-foreground">{job.description}</p>
      )}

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

      {(approveState.error || rejectState.error || changesState.error) && (
        <p role="alert" className="mt-3 text-sm text-destructive">{approveState.error ?? rejectState.error ?? changesState.error}</p>
      )}
      {(approveState.success || rejectState.success || changesState.success) && (
        <p role="status" className="mt-3 text-sm text-emerald-700">{approveState.success ?? rejectState.success ?? changesState.success}</p>
      )}
    </article>
  );
}

export default function AdminView({ pendingJobs }: { pendingJobs: AdminReviewJob[] }) {
  return (
    <>
      <PageHeader title="Admin" subtitle="Moderate paid job submissions" />
      <main className="container-page py-8">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary"><ClipboardCheck className="h-5 w-5" /></span>
          <div><h1 className="font-heading text-lg font-bold">Moderation queue</h1><p className="text-sm text-muted-foreground">{pendingJobs.length} job{pendingJobs.length === 1 ? "" : "s"} waiting for review</p></div>
        </div>
        {pendingJobs.length === 0 ? <p className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No paid jobs are awaiting review.</p> : <div className="space-y-3">{pendingJobs.map((job) => <ModerationForm key={job.id} job={job} />)}</div>}
      </main>
    </>
  );
}
