import React, { useState } from "react";
import { Flag, X } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

const reasons = {
  id: ["Penipuan", "Lowongan palsu", "Informasi salah", "Lowongan kedaluwarsa", "Gaji menyesatkan", "Konten dilarang", "Diskriminasi", "Lainnya"],
  en: ["Scam", "Fake vacancy", "Incorrect information", "Expired vacancy", "Misleading salary", "Prohibited content", "Discrimination", "Other"],
};

export default function ReportJob({ job }) {
  const { t, lang } = useLang();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [done, setDone] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    setDone(true);
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-destructive"
      >
        <Flag className="h-4 w-4" /> {t("report_job")}
      </button>

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setDone(false); setReason(""); setDetails(""); } }}>
        <DialogContent className="sm:max-w-md">
          {done ? (
            <div className="py-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Flag className="h-6 w-6" />
              </div>
              <p className="mt-3 font-semibold text-foreground">{t("report_thanks")}</p>
              <Button className="mt-4" onClick={() => setOpen(false)}>OK</Button>
            </div>
          ) : (
            <form onSubmit={submit}>
              <DialogHeader>
                <DialogTitle>{t("report_title")}</DialogTitle>
                <DialogDescription className="sr-only">{job.title}</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-foreground">{t("report_reason")}</label>
                  <div className="grid grid-cols-2 gap-2">
                    {reasons[lang].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setReason(r)}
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
                  <label className="mb-1.5 block text-sm font-medium text-foreground">{t("report_details")}</label>
                  <Textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={3} />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" disabled={!reason} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                  {t("report_submit")}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}