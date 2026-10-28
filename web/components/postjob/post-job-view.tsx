"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, ChevronLeft, ChevronRight, Copy, CreditCard, Loader2, ShieldAlert } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { useTurnstileToken, TurnstileMount } from "@/components/ui/turnstile-widget";
import type { Package } from "@/types";
import { shortenUrl, copyText } from "@/lib/short-link";
import PageHeader from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import JobInfoStep, { plainTextLength } from "./job-info-step";
import { parseExtraTitles, TITLE_MAX, TITLE_MIN } from "@/lib/job-titles";
import CompanyStep from "./company-step";
import PackageStep from "./package-step";
import PreviewStep from "./preview-step";

export interface PostForm {
  title: string;
  /**
   * Additional role titles for the same posting (optional, max 10). Raw rows —
   * cleaned with parseExtraTitles() before submit.
   */
  extraTitles: string[];
  company: string;
  categorySlug: string;
  categorySlugs: string[];
  /** All selected job type ids (max 4). `type` is the primary/first one. */
  type: string;
  typeIds: string[];
  /** All selected branch location ids (max 5). `regency` is the primary/first one. */
  regency: string;
  locationIds: string[];
  /** Detailed branches with area per location (max 5). */
  branches: Array<{ regency: string; area: string }>;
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
  logoUrl: string;
  /** Optional job poster image (uploaded to the `posters` bucket). */
  posterUrl: string;
  whatsapp: string;
  email: string;
  applyUrl: string;
  applyMethods: string[];
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  pkgId: string;
  confirmAccurate: boolean;
  agreeTerms: boolean;
}

const emptyForm: PostForm = {
  title: "",
  extraTitles: [],
  company: "",
  categorySlug: "",
  categorySlugs: [],
  type: "",
  typeIds: [] as string[],
  regency: "",
  locationIds: [] as string[],
  branches: [] as Array<{ regency: string; area: string }>,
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
  logoUrl: "",
  posterUrl: "",
  whatsapp: "",
  email: "",
  applyUrl: "",
  applyMethods: ["wa"],
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  pkgId: "BASIC",
  confirmAccurate: false,
  agreeTerms: false,
};

const lines = (v: string) =>
  v.split("\n").map((s) => s.trim().replace(/^[-•*]\s*/, "")).filter(Boolean);

/**
 * Server error code → translation key. The API returns bare codes like
 * TITLE_LENGTH; we show a friendly bilingual message instead, falling back
 * to the raw code for anything unmapped (t() returns the key as-is).
 */
const SERVER_ERROR_KEY: Record<string, string> = {
  TITLE_LENGTH: "err_title_length",
  COMPANY_REQUIRED: "err_company",
  DESCRIPTION_TOO_SHORT: "err_desc_min",
  DESCRIPTION_TOO_LONG: "err_desc_long",
  CONTACT_NAME_REQUIRED: "err_required",
  CONTACT_EMAIL_INVALID: "err_email",
  CONTACT_PHONE_REQUIRED: "err_phone",
  TERMS_NOT_AGREED: "err_terms",
  PACKAGE_REQUIRED: "err_select",
  SALARY_INVALID: "err_salary_invalid",
  SALARY_RANGE: "err_salary_range",
  APPLY_METHOD_REQUIRED: "err_apply_method",
  APPLY_URL_INVALID: "err_apply_url",
  LOGO_URL_INVALID: "err_logo_url",
  POSTER_URL_INVALID: "err_poster_url",
  EXTRA_TITLE_INVALID: "err_extra_titles",
  CATEGORY_INVALID: "err_taxonomy",
  TYPE_INVALID: "err_taxonomy",
  LOCATION_INVALID: "err_taxonomy",
  AREA_INVALID: "err_taxonomy",
  TURNSTILE_FAILED: "err_turnstile",
  RATE_LIMITED: "err_rate_limited",
  INVALID_JSON: "err_submit_failed",
  SUBMIT_FAILED: "err_submit_failed",
  PAYMENT_FAILED: "err_submit_failed",
};

type PaymentOutcome =
  | { mode: "redirect"; url: string }
  /** No gateway configured (dev) — job saved, no payment needed. */
  | { mode: "pending" }
  | { mode: "error"; message: string };

/** Start (or idempotently re-start) payment for a submission. */
const startPayment = async (submissionId: string, managementToken: string): Promise<PaymentOutcome> => {
  try {
    const payRes = await fetch("/api/payments/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submissionId, managementToken }),
    });
    const payData = (await payRes.json().catch(() => ({}))) as { redirectUrl?: string; error?: string };
    if (!payRes.ok) return { mode: "error", message: payData.error ?? "PAYMENT_FAILED" };
    if (!payData.redirectUrl) return { mode: "pending" };
    return { mode: "redirect", url: payData.redirectUrl };
  } catch {
    return { mode: "error", message: "PAYMENT_FAILED" };
  }
};

export default function PostJobView({ packages }: { packages: Package[] }) {
  const { t } = useLang();
  const turnstile = useTurnstileToken();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<PostForm>(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [verifyingTurnstile, setVerifyingTurnstile] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [result, setResult] = useState<{ managementToken: string; submissionId: string } | null>(null);
  const [copied, setCopied] = useState<null | "short" | "full">(null);
  // Interstitial while the browser navigates to the Midtrans payment page —
  // on slow connections the navigation can take a while (or stall), so the
  // user must see that they are being redirected plus a manual fallback.
  const [pendingRedirect, setPendingRedirect] = useState<{
    url: string;
    submissionId: string;
    managementToken: string;
  } | null>(null);
  const [showPayFallback, setShowPayFallback] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [retrying, setRetrying] = useState(false);

  const set = <K extends keyof PostForm>(key: K, val: PostForm[K]) => setForm((f) => ({ ...f, [key]: val }));

  /** Store a human-readable message for a server error code (falls back to the raw code). */
  const showServerError = (code: string) => setSubmitError(t(SERVER_ERROR_KEY[code] ?? code));

  const copyManageLink = async (token: string) => {
    const full = `${window.location.origin}/manage/job/${token}`;
    // Prefer a short link (is.gd via /api/shorten); fall back to the full URL.
    const short = await shortenUrl(full);
    const ok = await copyText(short ?? full);
    if (ok) {
      setCopied(short ? "short" : "full");
      setTimeout(() => setCopied(null), 2500);
    }
  };

  const steps = [
    { key: "job", label: t("step_job") },
    { key: "company", label: t("step_company") },
    { key: "package", label: t("step_package") },
    { key: "preview", label: t("step_preview") },
  ];

  const canNext = () => {
    const salaryMinNum = form.salaryMin ? Number(form.salaryMin) : null;
    const salaryMaxNum = form.salaryMax ? Number(form.salaryMax) : null;
    const salaryOk = !(salaryMinNum !== null && salaryMaxNum !== null && salaryMaxNum < salaryMinNum);
    const titleLen = form.title.trim().length;
    // Optional extra roles for the SAME posting — every filled row must be usable.
    const extra = parseExtraTitles(form.extraTitles, form.title);
    if (step === 0)
      return salaryOk && titleLen >= TITLE_MIN && titleLen <= TITLE_MAX && !extra.invalid &&
        !!form.company && !!form.categorySlug && form.typeIds.length > 0 && form.locationIds.length > 0 &&
        plainTextLength(form.description) >= 30;
    if (step === 1) {
      const hasApply = form.applyMethods.length > 0 &&
        (form.applyMethods.includes("wa") ? form.whatsapp.trim().length >= 9 : true) &&
        (form.applyMethods.includes("email") ? /.+@.+\..+/.test(form.email) : true) &&
        (form.applyMethods.includes("external") ? /^https?:\/\//.test(form.applyUrl.trim()) : true);
      return hasApply && !!form.contactName && /.+@.+\..+/.test(form.contactEmail) && form.contactPhone.trim().length >= 9;
    }
    if (step === 2) return !!form.pkgId;
    if (step === 3) return form.confirmAccurate && form.agreeTerms;
    return true;
  };

  const goNext = () => {
    if (canNext()) {
      setShowErrors(false);
      setStep((s) => s + 1);
    } else {
      setShowErrors(true);
    }
  };

  // Mobile: after any step change (next/back/chip) return to the top of the
  // form, since the nav buttons sit at the bottom of a long page.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  // The submit error banner is rendered at the top of the form; scroll up so
  // the user actually sees it after clicking Submit & Pay at the bottom.
  useEffect(() => {
    if (submitError) window.scrollTo({ top: 0, behavior: "smooth" });
  }, [submitError]);

  const submit = async () => {
    setSubmitting(true);
    setSubmitError("");
    try {
      // Get a fresh token right before submitting — Turnstile tokens expire
      // after ~5 minutes, so one solved on page load is stale by now.
      setVerifyingTurnstile(true);
      const turnstileToken = await turnstile.getToken();
      setVerifyingTurnstile(false);
      // Consume the token immediately: Cloudflare tokens are single-use (they
      // are invalidated on the server once *verified*, even when the submit
      // then fails for a business reason like SALARY_RANGE). Clearing it now
      // forces the next submit to re-solve instead of reusing a used token
      // (which caused intermittent TURNSTILE_FAILED on a retry).
      turnstile.reset();
      const send = async (token: string | undefined) =>
        fetch("/api/post-job", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
          title: form.title,
          extraTitles: parseExtraTitles(form.extraTitles, form.title).titles,
          company: form.company,
          companyWebsite: form.website,
          companyInstagram: form.instagram,
          companyLogoUrl: form.logoUrl,
          posterUrl: form.posterUrl,
          companyDescription: form.companyDesc,
          description: form.description,
          responsibilities: lines(form.responsibilities),
          requirements: lines(form.requirements),
          benefits: lines(form.benefits),
          skills: lines(form.skills),
          languages: [],
          salaryMin: form.salaryMin ? Number(form.salaryMin) : null,
          salaryMax: form.salaryMax ? Number(form.salaryMax) : null,
          salaryVisible: form.salaryVisible,
          experience: form.experience,
          education: form.education,
          positions: Number(form.positions) || 1,
          deadline: form.deadline || null,
          workMode: form.workMode,
          categorySlug: form.categorySlug,
          type: form.type,
          typeIds: form.typeIds,
          regency: form.regency,
          locationIds: form.locationIds,
          branches: form.branches,
          area: form.area,
          applyMethods: form.applyMethods,
          applyWhatsapp: form.applyMethods.includes("wa") ? form.whatsapp : "",
          applyEmail: form.applyMethods.includes("email") ? form.email : "",
          applyUrl: form.applyMethods.includes("external") ? form.applyUrl.trim() : "",
          applyWeb: form.applyMethods.includes("web"),
          packageCode: form.pkgId,
          contactName: form.contactName,
          contactEmail: form.contactEmail,
          contactPhone: form.contactPhone,
          agreeTerms: form.agreeTerms,
          turnstileToken: token ?? "",
        }),
      });

      let res = await send(turnstileToken);
      let data = await res.json();
      // One automatic retry with a fresh token if the first one was rejected.
      if (!res.ok && data.error === "TURNSTILE_FAILED") {
        setVerifyingTurnstile(true);
        const retryToken = await turnstile.getToken();
        setVerifyingTurnstile(false);
        turnstile.reset(); // single-use — never reuse the retry token either
        const retryRes = await send(retryToken);
        data = await retryRes.json();
        if (retryRes.ok) {
          res = retryRes;
        } else {
          showServerError(data.error ?? "SUBMIT_FAILED");
          return;
        }
      }
      if (!res.ok) {
        showServerError(data.error ?? "SUBMIT_FAILED");
        return;
      }

      // 2) Start payment (Midtrans Snap when configured; dev = skip)
      const outcome = await startPayment(data.submissionId, data.managementToken);
      if (outcome.mode === "redirect") {
        setPendingRedirect({
          url: outcome.url,
          submissionId: data.submissionId,
          managementToken: data.managementToken,
        });
        return;
      }
      setResult({ managementToken: data.managementToken, submissionId: data.submissionId });
      if (outcome.mode === "error") setPaymentError(outcome.message);
    } catch {
      showServerError("SUBMIT_FAILED");
    } finally {
      setSubmitting(false);
    }
  };

  const retryPayment = async () => {
    if (!result) return;
    setRetrying(true);
    setPaymentError("");
    const outcome = await startPayment(result.submissionId, result.managementToken);
    setRetrying(false);
    if (outcome.mode === "redirect") {
      setPendingRedirect({
        url: outcome.url,
        submissionId: result.submissionId,
        managementToken: result.managementToken,
      });
      return;
    }
    if (outcome.mode === "error") setPaymentError(outcome.message);
  };

  // Auto-redirect to the payment page shortly after the interstitial paints,
  // and reveal a manual fallback button if the navigation hasn't happened
  // after a while (slow connections can stall or block the redirect).
  useEffect(() => {
    if (!pendingRedirect) return;
    window.scrollTo({ top: 0, behavior: "smooth" });
    const nav = setTimeout(() => {
      window.location.href = pendingRedirect.url;
    }, 400);
    const fallback = setTimeout(() => setShowPayFallback(true), 6000);
    return () => {
      clearTimeout(nav);
      clearTimeout(fallback);
    };
  }, [pendingRedirect]);

  if (pendingRedirect) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-8 text-center">
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
          <h1 className="mt-4 font-heading text-2xl font-bold">{t("redirecting_title")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("redirecting_payment")}</p>
          <div className="mt-5 rounded-xl bg-secondary/60 p-4 text-left text-sm">
            <p className="text-muted-foreground">{t("submission_id")}</p>
            <p className="font-mono font-semibold text-foreground">
              BK-{pendingRedirect.submissionId.slice(0, 8).toUpperCase()}
            </p>
          </div>
          {showPayFallback ? (
            <div className="mt-5">
              <p className="text-sm text-muted-foreground">{t("redirect_fallback_hint")}</p>
              <Button className="mt-3 w-full" onClick={() => (window.location.href = pendingRedirect.url)}>
                <CreditCard className="mr-1.5 h-4 w-4" />
                {t("continue_payment")}
              </Button>
            </div>
          ) : null}
          <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left dark:border-amber-800 dark:bg-amber-950">
            <p className="flex items-center gap-1.5 text-sm font-bold text-amber-800 dark:text-amber-300">
              <ShieldAlert className="h-4 w-4" />
              {t("manage_link_warning_title")}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-amber-800/90 dark:text-amber-300/90">
              {t("manage_link_warning_body")} {t("manage_link_emailed")}
            </p>
          </div>
          <Button
            variant="outline"
            className="mt-4 w-full"
            onClick={() => void copyManageLink(pendingRedirect.managementToken)}
          >
            {copied ? <Check className="mr-1.5 h-4 w-4" /> : <Copy className="mr-1.5 h-4 w-4" />}
            {copied ? (copied === "short" ? t("copied_short") : t("copied")) : t("copy_link")}
          </Button>
          <Button asChild variant="outline" className="mt-2 w-full">
            <Link href={`/manage/job/${pendingRedirect.managementToken}`}>{t("manage_title")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (result) {
    return (
      <div className="container-page py-16">
        <div className="mx-auto max-w-md rounded-2xl border border-border bg-card p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-heading text-2xl font-bold">{t("submit")} Γ£ô</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("trust_reviewed")} {t("manage_title")}.
          </p>
          <div className="mt-5 rounded-xl bg-secondary/60 p-4 text-left text-sm">
            <p className="text-muted-foreground">{t("submission_id")}</p>
            <p className="font-mono font-semibold text-foreground">BK-{result.submissionId.slice(0, 8).toUpperCase()}</p>
          </div>
          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-left dark:border-amber-800 dark:bg-amber-950">
            <p className="flex items-center gap-1.5 text-sm font-bold text-amber-800 dark:text-amber-300">
              <ShieldAlert className="h-4 w-4" />
              {t("manage_link_warning_title")}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-amber-800/90 dark:text-amber-300/90">
              {t("manage_link_warning_body")} {t("manage_link_emailed")}
            </p>
          </div>
          {paymentError ? (
            <div className="mt-4 rounded-xl bg-red-50 p-4 text-left text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
              <p>{t("payment_start_failed")}</p>
              <Button size="sm" className="mt-3 w-full" onClick={() => void retryPayment()} disabled={retrying}>
                {retrying ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <CreditCard className="mr-1.5 h-4 w-4" />}
                {t("retry_payment")}
              </Button>
            </div>
          ) : null}
          <Button asChild className="mt-5 w-full">
            <Link href={`/manage/job/${result.managementToken}`}>{t("manage_title")}</Link>
          </Button>
          <Button
            variant="outline"
            className="mt-2 w-full"
            onClick={() => void copyManageLink(result.managementToken)}
          >
            {copied ? <Check className="mr-1.5 h-4 w-4" /> : <Copy className="mr-1.5 h-4 w-4" />}
            {copied ? (copied === "short" ? t("copied_short") : t("copied")) : t("copy_link")}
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
          {submitError ? (
            <p role="alert" className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
              {submitError}
            </p>
          ) : null}

          {step === 0 && <JobInfoStep form={form} set={set} showErrors={showErrors} />}
          {step === 1 && <CompanyStep form={form} set={set} showErrors={showErrors} />}
          {step === 2 && <PackageStep packages={packages} selected={form.pkgId} onSelect={(id) => set("pkgId", id)} />}
          {step === 3 && <PreviewStep form={form} packages={packages} set={set} />}

          <TurnstileMount containerRef={turnstile.containerRef} />

          <div className="mt-8 flex items-center justify-between border-t border-border pt-6">
            <Button variant="outline" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} className="rounded-full">
              <ChevronLeft className="mr-1 h-4 w-4" /> {t("back")}
            </Button>
            {step < 3 ? (
              <Button onClick={goNext} className="rounded-full">
                {t("next")} <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={() => submit()} disabled={!canNext() || submitting} aria-busy={submitting} className="rounded-full">
                {submitting && verifyingTurnstile ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> {t("verifying_turnstile")}
                  </>
                ) : submitting ? (
                  <>
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> {t("processing_payment")}
                  </>
                ) : (
                  <>
                    <CreditCard className="mr-1.5 h-4 w-4" /> {t("submit")}
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}