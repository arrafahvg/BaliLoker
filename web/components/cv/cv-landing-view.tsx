"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Loader2, Lock, Sparkles } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import PageHeader from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { formatIDR } from "@/data/seed";
import { CvSheet, CV_TEMPLATES } from "@/lib/cv/templates";
import type { CvData } from "@/lib/cv/resume";

/**
 * CV Maker landing page.
 *
 * The template gallery renders real `CvSheet`s from a sample `CvData`, so a
 * template can never be advertised with a look it does not actually produce.
 *
 * The prop type is declared locally instead of importing from
 * `lib/cv/repository` (which is `server-only`) so no server module can leak into
 * this client bundle.
 */
export interface CvPricing {
  basePrice: number;
  finalPrice: number;
  hasPromo: boolean;
  discountPercent: number;
  tagline: string;
  features: string[];
}

export default function CvLandingView({
  pricing,
  sample,
  docLang,
}: {
  pricing: CvPricing | null;
  sample: CvData;
  docLang: "id" | "en";
}) {
  const { t } = useLang();
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  // Price label follows the admin-set price in `cv_products` (via `pricing`
  // prop). Free (0 / 100% promo) gets its own copy; otherwise the template
  // `cv_hero_paid` ("Unduh PDF hanya {price}") is filled with the live price.
  // If an admin translation override lacks the {price} placeholder, the price
  // is appended so the number can never silently disappear.
  const paidLabel = !pricing
    ? ""
    : pricing.finalPrice <= 0
      ? t("cv_hero_paid_free")
      : (() => {
          const template = t("cv_hero_paid");
          const price = formatIDR(pricing.finalPrice);
          return template.includes("{price}") ? template.replace("{price}", price) : `${template} ${price}`;
        })();

  async function start() {
    if (starting) return;
    setStarting(true);
    setError("");
    try {
      const res = await fetch("/api/cv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang: docLang }),
      });
      const json = (await res.json().catch(() => ({}))) as { token?: string };
      if (!res.ok || !json.token) throw new Error("START_FAILED");
      router.push(`/cv/${json.token}`);
    } catch {
      setError(t("cv_start_error"));
      setStarting(false);
    }
  }

  const steps = [t("cv_step_1"), t("cv_step_2"), t("cv_step_3")];

  return (
    <>
      <PageHeader title={t("cv_title")} subtitle={t("cv_sub")} />

      <div className="container-page py-10">
        <div className="mx-auto max-w-5xl">
          {/* Hero */}
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-primary">
                <Sparkles className="h-3.5 w-3.5" />
                {t("cv_hero_free")}
              </span>
              {pricing ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-accent-foreground">
                  <Lock className="h-3.5 w-3.5" />
                  {paidLabel}
                </span>
              ) : null}
            </div>

            <ol className="mt-6 grid gap-4 sm:grid-cols-3">
              {steps.map((step, i) => (
                <li key={i} className="rounded-2xl border border-border p-4">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                    {i + 1}
                  </span>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{step}</p>
                </li>
              ))}
            </ol>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button onClick={start} disabled={starting} size="lg" className="rounded-full">
                {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {starting ? t("cv_starting") : t("cv_start")}
              </Button>
              {pricing ? (
                <p className="text-sm text-muted-foreground">
                  {paidLabel} · {t("cv_hero_free")}
                </p>
              ) : null}
            </div>
            {error ? <p className="mt-3 text-sm font-medium text-destructive">{error}</p> : null}
          </div>

          {/* Template gallery */}
          <h2 className="mt-12 font-heading text-xl font-bold text-foreground">{t("cv_templates_title")}</h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-3">
            {CV_TEMPLATES.map((tpl) => (
              <div key={tpl.code} className="overflow-hidden rounded-2xl border border-border bg-card">
                <div className="max-h-[420px] overflow-hidden border-b border-border bg-white">
                  <div className="cv-gallery-zoom mx-auto" style={{ width: "210mm" }}>
                    <CvSheet data={{ ...sample, template: tpl.code }} />
                  </div>
                </div>
                <div className="p-4">
                  <p className="font-heading text-sm font-bold text-foreground">{t(tpl.nameKey)}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t(tpl.descKey)}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Price + what you get */}
          <div className="mt-12 grid gap-5 lg:grid-cols-2">
            <div className="rounded-3xl border border-border bg-card p-6">
              <h2 className="font-heading text-xl font-bold text-foreground">{t("cv_price_title")}</h2>
              {pricing ? (
                <>
                  <div className="mt-3 flex flex-wrap items-baseline gap-2">
                    {pricing.hasPromo ? (
                      <span className="font-heading text-base font-semibold text-muted-foreground line-through">
                        {formatIDR(pricing.basePrice)}
                      </span>
                    ) : null}
                    <span className="font-heading text-3xl font-extrabold text-foreground">
                      {formatIDR(pricing.finalPrice)}
                    </span>
                    {pricing.hasPromo ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                        -{pricing.discountPercent}%
                      </span>
                    ) : null}
                  </div>
                  <ul className="mt-4 space-y-2">
                    <li className="flex items-start gap-2 text-sm text-muted-foreground">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      {t("cv_hero_free")}
                    </li>
                    <li className="flex items-start gap-2 text-sm text-muted-foreground">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      {paidLabel}
                    </li>
                  </ul>
                </>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">{t("cv_hero_free")}</p>
              )}
              <Button onClick={start} disabled={starting} className="mt-5 w-full rounded-full">
                {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                {starting ? t("cv_starting") : t("cv_start")}
              </Button>
            </div>

            <div className="rounded-3xl border border-border bg-card p-6">
              <h2 className="font-heading text-xl font-bold text-foreground">{t("cv_features_title")}</h2>
              {pricing?.tagline ? (
                <p className="mt-1 text-sm text-muted-foreground">{pricing.tagline}</p>
              ) : null}
              <ul className="mt-4 space-y-2">
                {(pricing?.features?.length
                  ? pricing.features
                  : [t("cv_step_1"), t("cv_step_2"), t("cv_step_3")]
                ).map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* FAQ — plain <details> so it works without any JavaScript */}
          <h2 className="mt-12 font-heading text-xl font-bold text-foreground">{t("cv_faq_title")}</h2>
          <div className="mt-4 space-y-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <details key={n} className="group rounded-2xl border border-border bg-card px-4 py-3">
                <summary className="cursor-pointer list-none text-sm font-semibold text-foreground">
                  <span className="mr-2 inline-block transition-transform group-open:rotate-90">▸</span>
                  {t(`cv_faq_q${n}`)}
                </summary>
                <p className="mt-2 pl-5 text-sm leading-relaxed text-muted-foreground">{t(`cv_faq_a${n}`)}</p>
              </details>
            ))}
          </div>

          {/* SEO copy + internal links (the CV maker also feeds the job board) */}
          <div className="mt-12 rounded-3xl bg-secondary/40 p-6">
            <h2 className="font-heading text-lg font-bold text-foreground">{t("cv_seo_title")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t("cv_seo_body")}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/jobs" className="text-sm font-semibold text-primary hover:underline">
                {t("nav_jobs")} →
              </Link>
              <Link href="/categories" className="text-sm font-semibold text-primary hover:underline">
                {t("nav_categories")} →
              </Link>
              <Link href="/guide" className="text-sm font-semibold text-primary hover:underline">
                {t("nav_guide")} →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}