"use client";

import { Mail, MessageCircle, MapPin } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import PageHeader from "@/components/layout/page-header";

export default function ContactView() {
  const { t, lang } = useLang();
  const rows = [
    { icon: Mail, label: "Email", value: "admin@balikerja.id" },
    { icon: MapPin, label: "Location", value: "Bali, Indonesia" },
  ];
  return (
    <>
      <PageHeader title={t("nav_contact")} subtitle={lang === "id" ? "Hubungi kami" : "Get in touch"} />
      <div className="container-page py-10">
        <div className="mx-auto max-w-md space-y-4">
          {rows.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/5 text-primary">
                <Icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-sm font-semibold text-foreground">{value}</p>
              </div>
            </div>
          ))}
          <a
            href="https://wa.me/6281234567890"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-2xl border border-border bg-[#25D366]/5 p-5 transition-colors hover:bg-[#25D366]/10"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#25D366]/10 text-[#25D366]">
              <MessageCircle className="h-5 w-5" />
            </span>
            <div>
              <p className="text-xs text-muted-foreground">WhatsApp</p>
              <p className="text-sm font-semibold text-foreground">+62 812-3456-7890</p>
            </div>
          </a>
        </div>
      </div>
    </>
  );
}