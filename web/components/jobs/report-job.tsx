"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { useTurnstileToken, TurnstileMount } from "@/components/ui/turnstile-widget";
import { Textarea } from "@/components/ui/input";
import type { Job, Lang } from "@/types";

const reasons: Record<Lang, string[]> = {
  id: ["Penipuan", "Lowongan palsu", "Informasi salah", "Lowongan kedaluwarsa", "Gaji menyesatkan", "Konten dilarang", "Diskriminasi", "Lainnya"],
  en: ["Scam", "Fake vacancy", "Incorrect information", "Expired vacancy", "Misleading salary", "Prohibited content", "Discrimination", "Other"],
};

export default function ReportJob({ job }: { job: Job }) {
  const { t, lang } = useLang();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const turnstile = useTurnstileToken();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const turnstileToken = await turnstile.getToken();
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: job.id, reason, details: details.trim() || undefined, turnstileToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "REPORT_FAILED");
        return;
      }
      setDone(true);
    } catch {
      setError("REPORT_FAILED");
    } finally {
      setSubmitting(false);
    }
  };

  const close = () => {
    setOpen(false);
    setDone(false);
    setReason("");
    setDetails("");
    setError("");
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-destructive"
      >
        <Flag className="h-4 w-4" /> {t("report_job")}
      </button>

      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : close())} className="p-0">
        <TurnstileMount containerRef={turnstile.containerRef} />
        {done ? (
          <div className="p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Flag className="h-6 w-6" />
            </div>
            <p className="mt-3 font-semibold text-foreground">{t("report_thanks")}</p>
            <Button className="mt-4" onClick={close}>
              OK
            </Button>
          </div>
        ) : (
          <form onSubmit={submit}>
            <DialogHeader>
              <DialogTitle>{t("report_title")}</DialogTitle>
              <DialogDescription>{job.title}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 px-5 py-2">
              <div>
                <p className="mb-1.5 block text-sm font-medium text-foreground">{t("report_reason")}</p>
                <div className="grid grid-cols-2 gap-2">
                  {reasons[lang].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => { setReason(r); setError(""); }}
                      className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                        reason === r ? "border-primary bg-primary/5 text-primary" : "border-border text-foreground hover:bg-secondary"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-1.5 block text-sm font-medium text-foreground">{t("report_details")}</p>
                <Textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} />
              </div>
              {error ? (
                <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                  {t("report_error")}
                </p>
              ) : null}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={close}>
                {t("cancel")}
              </Button>
              <Button
                type="submit"
                disabled={!reason || submitting}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {submitting ? "…" : t("report_submit")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </Dialog>
    </>
  );
}
