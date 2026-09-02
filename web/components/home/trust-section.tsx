"use client";

import { ShieldCheck, Wallet, UserX } from "lucide-react";
import { useLang } from "@/lib/i18n/context";

export default function TrustSection() {
  const { t } = useLang();
  const items = [
    { icon: ShieldCheck, text: t("trust_reviewed") },
    { icon: Wallet, text: t("trust_free") },
    { icon: UserX, text: t("trust_noreg") },
  ];
  return (
    <section className="container-page pb-10 sm:pb-14">
      <div className="grid gap-3 sm:grid-cols-3">
        {items.map(({ icon: Icon, text }) => (
          <div key={text} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/5 text-primary">
              <Icon className="h-5 w-5" />
            </span>
            <p className="text-sm font-medium text-foreground">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}