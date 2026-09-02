import React from "react";
import { ShieldCheck, Wallet, UserX } from "lucide-react";
import { useLang } from "@/i18n/LanguageContext";

export default function TrustSection() {
  const { t } = useLang();
  const items = [
    { icon: ShieldCheck, text: t("trust_reviewed") },
    { icon: Wallet, text: t("trust_free") },
    { icon: UserX, text: t("trust_noreg") },
  ];
  return (
    <section className="container-page py-10 sm:py-14">
      <div className="rounded-3xl border border-border bg-card p-8 sm:p-10">
        <h2 className="text-center font-heading text-2xl font-bold tracking-tight sm:text-3xl">{t("trust_title")}</h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-3">
          {items.map(({ icon: Icon, text }) => (
            <div key={text} className="flex flex-col items-center text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Icon className="h-6 w-6" />
              </span>
              <p className="mt-3 max-w-xs text-sm font-medium text-foreground">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}