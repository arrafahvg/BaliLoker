"use client";

import Link from "next/link";
import { ShieldCheck, Wallet, UserX, Sparkles } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import PageHeader from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";

export default function AboutView() {
  const { t, lang } = useLang();
  return (
    <>
      <PageHeader title={t("nav_about")} subtitle={t("tagline")} />
      <div className="container-page py-10">
        <div className="mx-auto max-w-2xl space-y-8">
          <p className="text-base leading-relaxed text-muted-foreground">
            {lang === "id"
              ? "BaliKerja adalah pasar lowongan kerja publik yang berfokus pada Bali. Kami menghubungkan pencari kerja dengan lowongan dari berbagai perusahaan di seluruh Bali — dari perhotelan, F&B, teknologi, hingga kreatif."
              : "BaliKerja is a public job marketplace focused on Bali. We connect job seekers with vacancies from companies across the island — from hospitality and F&B to tech and creative."}
          </p>
          <p className="text-base leading-relaxed text-muted-foreground">
            {lang === "id"
              ? "Gratis untuk pencari kerja, tanpa registrasi. Untuk pemberi kerja, pasang lowongan dengan harga murah dan proses tinjauan admin sebelum ditayangkan."
              : "Free for job seekers, no registration. For employers, post a vacancy at a cheap price with admin review before publication."}
          </p>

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
            <Button asChild className="mt-4 rounded-full bg-background text-foreground hover:bg-background/90">
              <Link href="/post-job">{t("employer_cta_btn")}</Link>
            </Button>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="font-heading text-base font-bold text-foreground">
              {lang === "id" ? "Informasi Legal" : "Legal Information"}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {lang === "id"
                ? "Pelajari ketentuan penggunaan, cara kami melindungi data Anda, dan jawaban untuk pertanyaan umum sebelum menggunakan Platform."
                : "Read our terms of use, how we protect your data, and answers to common questions before using the Platform."}
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              <Link href="/terms" className="rounded-xl border border-border px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-secondary">
                {lang === "id" ? "Syarat & Ketentuan" : "Terms & Conditions"}
              </Link>
              <Link href="/privacy" className="rounded-xl border border-border px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-secondary">
                {lang === "id" ? "Kebijakan Privasi" : "Privacy Policy"}
              </Link>
              <Link href="/faq" className="rounded-xl border border-border px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-secondary">
                {lang === "id" ? "Pertanyaan Umum" : "FAQ"}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}