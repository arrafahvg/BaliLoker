import React from "react";
import { Link } from "react-router-dom";
import { UserSearch, Building2, ArrowRight } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";

export default function HowItWorks() {
  const { t, lang } = useLang();

  const cards = [
    {
      icon: UserSearch,
      title: t("howitworks_seekers"),
      desc: lang === "id" ? "Cari lowongan dan lamar langsung lewat WhatsApp, email, atau tautan pemberi kerja — gratis, tanpa registrasi." : "Search vacancies and apply directly via WhatsApp, email, or the employer's link — free, no registration.",
      to: "/guide",
      cta: t("guide_seekers_cta"),
    },
    {
      icon: Building2,
      title: t("howitworks_employers"),
      desc: lang === "id" ? "Pasang lowongan dalam 4 langkah mudah, mulai dari Rp5.000, dan tayang setelah diperiksa admin." : "Post a vacancy in 4 easy steps from Rp5,000, live after admin review.",
      to: "/guide",
      cta: t("guide_employers_cta"),
    },
  ];

  return (
    <section className="container-page py-10 sm:py-14">
      <div className="text-center">
        <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">{t("howitworks_title")}</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground sm:text-base">{t("howitworks_sub")}</p>
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {cards.map(({ icon: Icon, title, desc, to, cta }) => (
          <Link
            key={title}
            to={to}
            className="group rounded-2xl border border-border bg-card p-6 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-primary/5"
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
    </section>
  );
}