"use client";

import Link from "next/link";
import { UserSearch, Building2, FileText, ArrowRight } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { PenjorVector } from "@/components/home/balinese-section-vectors";

export default function HowItWorksSection() {
  const { t, lang } = useLang();

  const cards = [
    {
      icon: UserSearch,
      title: t("howitworks_seekers"),
      desc: lang === "id"
        ? "Cari lowongan dan lamar langsung lewat WhatsApp, email, atau tautan pemberi kerja, gratis dan tanpa registrasi."
        : "Search vacancies and apply directly via WhatsApp, email, or the employer's link, free and no registration.",
      cta: t("guide_seekers_cta"),
      href: "/guide",
    },
    {
      icon: Building2,
      title: t("howitworks_employers"),
      desc: lang === "id"
        ? "Pasang lowongan langkah demi langkah dengan harga murah, dan tayang setelah diperiksa admin."
        : "Post a vacancy step by step at a cheap price, live after admin review.",
      cta: t("guide_employers_cta"),
      href: "/guide",
    },
    {
      icon: FileText,
      title: lang === "id" ? "Cara Bikin CV" : "How to Make a CV",
      desc: lang === "id"
        ? "Bikin CV profesional gratis: pilih template, isi data, lihat pratinjau A4, lalu unduh PDF dengan harga murah — tanpa registrasi."
        : "Build a professional CV for free: pick a template, fill in your details, preview it on A4, then download the PDF at a cheap price — no registration.",
      cta: t("nav_cv"),
      href: "/cv",
    },
  ];

  return (
    <section className="relative isolate overflow-hidden bg-gradient-to-b from-background via-[#F4FBF7]/30 to-background">
      <PenjorVector />
      <div className="container-page relative z-10 py-10 sm:py-14">
        <div className="text-center">
          <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{t("howitworks_title")}</h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">{t("howitworks_sub")}</p>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map(({ icon: Icon, title, desc, cta, href }) => (
            <Link
              key={title}
              href={href}
              className="group rounded-2xl border border-border bg-transparent p-6 backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-6 w-6" />
              </span>
              <h3 className="mt-4 font-heading text-lg font-bold text-foreground group-hover:text-primary">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{desc}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                {cta} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}