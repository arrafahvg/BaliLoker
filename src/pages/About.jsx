import React from "react";
import { Waves, ShieldCheck, Wallet, UserX, Sparkles } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

export default function About() {
  const { t, lang } = useLang();
  return (
    <>
      <PageHeader title={t("nav_about")} subtitle={t("tagline")} />
      <div className="container-page py-10">
        <div className="mx-auto max-w-2xl space-y-8">
          <div className="prose prose-sm max-w-none">
            <p className="text-base leading-relaxed text-muted-foreground">
              {lang === "id"
                ? "BaliKerja adalah pasar lowongan kerja publik yang berfokus pada Bali. Kami menghubungkan pencari kerja dengan lowongan dari berbagai perusahaan di seluruh Bali — dari perhotelan, F&B, teknologi, hingga kreatif."
                : "BaliKerja is a public job marketplace focused on Bali. We connect job seekers with vacancies from companies across the island — from hospitality and F&B to tech and creative."}
            </p>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              {lang === "id"
                ? "Gratis untuk pencari kerja, tanpa registrasi. Untuk pemberi kerja, pasang lowongan mulai Rp5.000 dengan proses tinjauan admin sebelum ditayangkan."
                : "Free for job seekers, no registration. For employers, post a vacancy from Rp5,000 with admin review before publication."}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { icon: ShieldCheck, text: t("trust_reviewed") },
              { icon: Wallet, text: t("trust_free") },
              { icon: UserX, text: t("trust_noreg") },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="rounded-xl border border-border bg-card p-4 text-center">
                <Icon className="mx-auto h-6 w-6 text-primary" />
                <p className="mt-2 text-sm font-medium text-foreground">{text}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl bg-primary p-6 text-center text-primary-foreground">
            <Sparkles className="mx-auto h-7 w-7" />
            <h2 className="mt-2 font-heading text-xl font-bold">{t("employer_cta_title")}</h2>
            <p className="mt-1 text-sm text-primary-foreground/80">{t("fromPrice")}</p>
            <Button asChild className="mt-4 rounded-full bg-accent text-accent-foreground hover:bg-accent/90">
              <Link to="/post-job">{t("employer_cta_btn")}</Link>
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}