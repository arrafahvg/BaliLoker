"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, CreditCard } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import PageHeader from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import JobInfoStep from "./job-info-step";
import CompanyStep from "./company-step";
import PackageStep from "./package-step";
import PreviewStep from "./preview-step";

export interface PostForm {
  title: string;
  company: string;
  categorySlug: string;
  type: string;
  regency: string;
  area: string;
  description: string;
  salaryMin: string;
  salaryMax: string;
  salaryVisible: boolean;
  experience: string;
  education: string;
  positions: string;
  deadline: string;
  startDate: string;
  workMode: string;
  responsibilities: string;
  requirements: string;
  benefits: string;
  skills: string;
  companyDesc: string;
  website: string;
  instagram: string;
  whatsapp: string;
  email: string;
  applyMethods: string[];
  pkgId: string;
  confirmAccurate: boolean;
  agreeTerms: boolean;
}

const emptyForm: PostForm = {
  title: "",
  company: "",
  categorySlug: "",
  type: "",
  regency: "",
  area: "",
  description: "",
  salaryMin: "",
  salaryMax: "",
  salaryVisible: true,
  experience: "",
  education: "",
  positions: "1",
  deadline: "",
  startDate: "",
  workMode: "onsite",
  responsibilities: "",
  requirements: "",
  benefits: "",
  skills: "",
  companyDesc: "",
  website: "",
  instagram: "",
  whatsapp: "",
  email: "",
  applyMethods: ["wa"],
  pkgId: "basic",
  confirmAccurate: false,
  agreeTerms: false,
};

export default function PostJobView() {
  const { t } = useLang();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<PostForm>(emptyForm);
  const [submitted, setSubmitted] = useState(false);

  const set = <K extends keyof PostForm>(key: K, val: PostForm[K]) => setForm((f) => ({ ...f, [key]: val }));

  const steps = [
    { key: "job", label: t("step_job") },
    { key: "company", label: t("step_company") },
    { key: "package", label: t("step_package") },
    { key: "preview", label: t("step_preview") },
  ];

  const canNext = () => {
    if (step === 0) return form.title && form.company && form.categorySlug && form.type && form.regency && form.description;
    if (step === 1) return form.applyMethods.length > 0;
    if (step === 2) return !!form.pkgId;
    if (step === 3) return form.confirmAccurate && form.agreeTerms;
    return true;
  };

  const submit = () => setSubmitted(true);

  if (submitted) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-heading text-2xl font-bold">{t("submit")} ✓</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("trust_reviewed")} {t("manage_title")}.
          </p>
          <div className="mt-5 rounded-xl bg-secondary/60 p-4 text-left text-sm">
            <p className="text-muted-foreground">{t("submission_id")}</p>
            <p className="font-mono font-semibold text-foreground">BK-{Date.now().toString().slice(-8)}</p>
          </div>
          <Button asChild className="mt-5 w-full">
            <Link href="/manage/job/demo-token-123">{t("manage_title")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={t("post_title")}
        subtitle={`${t("step")} ${step + 1} ${t("of")} ${steps.length} — ${steps[step].label}`}
      />

      <div className="border-b border-border bg-card">
        <div className="container-page py-4">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {steps.map((s, i) => (
              <div key={s.key} className="flex shrink-0 items-center gap-2">
                <button
                  onClick={() => i <= step && setStep(i)}
                  className={cn(
                    "flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                    i === step ? "bg-primary text-primary-foreground" : i < step ? "bg-primary/10 text-primary" : "text-muted-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold",
                      i === step ? "bg-primary-foreground text-primary" : i < step ? "bg-primary text-primary-foreground" : "bg-secondary"
                    )}
                  >
                    {i < step ? <Check className="h-3 w-3" /> : i + 1}
                  </span>
                  <span className="hidden sm:inline">{s.label}</span>
                </button>
                {i < steps.length - 1 && <span className="h-px w-4 shrink-0 bg-border sm:w-8" />}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="container-page py-8">
        <div className="mx-auto max-w-2xl">
          {step === 0 && <JobInfoStep form={form} set={set} />}
          {step === 1 && <CompanyStep form={form} set={set} />}
          {step === 2 && <PackageStep selected={form.pkgId} onSelect={(id) => set("pkgId", id)} />}
          {step === 3 && <PreviewStep form={form} pkgId={form.pkgId} set={set} />}

          <div className="mt-8 flex items-center justify-between border-t border-border pt-6">
            <Button variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} className="rounded-full">
              <ChevronLeft className="mr-1 h-4 w-4" /> {t("back")}
            </Button>
            {step < 3 ? (
              <Button onClick={() => setStep((s) => s + 1)} disabled={!canNext()} className="rounded-full">
                {t("next")} <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={submit} disabled={!canNext()} className="rounded-full">
                <CreditCard className="mr-1.5 h-4 w-4" /> {t("submit")}
              </Button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}