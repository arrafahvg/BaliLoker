import React from "react";
import { Check, X, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { useLang } from "@/i18n/LanguageContext";
import { formatIDR } from "@/data/mockData";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function ReviewQueue({ pending, onApprove, onReject }) {
  const { t, lang } = useLang();
  const [rejecting, setRejecting] = React.useState(null);
  const [reason, setReason] = React.useState("");

  if (pending.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card py-12 text-center">
        <Check className="mx-auto h-8 w-8 text-emerald-500" />
        <p className="mt-2 font-semibold text-foreground">{t("admin_pending_empty")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {pending.map((job) => (
        <div key={job.id} className="rounded-2xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate font-heading text-base font-bold text-foreground">{job.title}</h3>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-600">{t("admin_status_pending")}</span>
              </div>
              <p className="truncate text-sm text-muted-foreground">{job.company} · {job.area}, {job.regency}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {job.category} · {job.type} · {job.salaryVisible ? `${formatIDR(job.salaryMin)} – ${formatIDR(job.salaryMax)}` : t("negotiable")}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button asChild variant="ghost" size="sm" className="rounded-lg">
                <Link to={`/jobs/${job.slug}`}><ExternalLink className="h-4 w-4" /></Link>
              </Button>
              <Button size="sm" className="rounded-lg bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => onApprove(job.id)}>
                <Check className="h-4 w-4" /> {t("admin_approve")}
              </Button>
              <Button size="sm" variant="outline" className="rounded-lg text-destructive hover:bg-destructive/10" onClick={() => setRejecting(job.id)}>
                <X className="h-4 w-4" /> {t("admin_reject")}
              </Button>
            </div>
          </div>

          {rejecting === job.id && (
            <div className="mt-3 flex flex-col gap-2 rounded-xl bg-secondary p-3 sm:flex-row sm:items-center">
              <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("admin_review_reason")} className="flex-1" />
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="rounded-lg" onClick={() => { setRejecting(null); setReason(""); }}>{t("admin_cancel")}</Button>
                <Button size="sm" className="rounded-lg bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { onReject(job.id, reason); setRejecting(null); setReason(""); }}>{t("admin_send")}</Button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}