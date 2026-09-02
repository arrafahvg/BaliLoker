"use client";

import { useLang } from "@/lib/i18n/context";
import { Input } from "@/components/ui/input";
import { Field } from "./form-fields";
import type { PostForm } from "./post-job-view";
import type { SetFn } from "./job-info-step";

const methods: { key: string; label: string; tKey: string }[] = [
  { key: "wa", label: "WhatsApp", tKey: "whatsapp" },
  { key: "email", label: "Email", tKey: "email" },
  { key: "url", label: "Website / External", tKey: "apply_via_web" },
];

export default function CompanyStep({ form, set }: { form: PostForm; set: SetFn }) {
  const { t } = useLang();

  const toggleMethod = (m: string) => {
    const has = form.applyMethods.includes(m);
    set(
      "applyMethods",
      has ? form.applyMethods.filter((x) => x !== m) : [...form.applyMethods, m]
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-medium text-foreground">{t("apply_methods")}</p>
        <div className="grid grid-cols-3 gap-2">
          {methods.map((m) => (
            <button
              key={m.key}
              type="button"
              onClick={() => toggleMethod(m.key)}
              className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
                form.applyMethods.includes(m.key)
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-border text-foreground hover:bg-secondary"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">{t("apply_methods_note")}</p>
      </div>

      {form.applyMethods.includes("wa") && (
        <Field label={`${t("whatsapp")} (62...)`}>
          <Input value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} placeholder="6281234567890" inputMode="tel" />
        </Field>
      )}
      {form.applyMethods.includes("email") && (
        <Field label={t("email")}>
          <Input value={form.email} onChange={(e) => set("email", e.target.value)} type="email" placeholder="hr@perusahaan.com" />
        </Field>
      )}

      <Field label={t("website")}>
        <Input value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="https://..." />
      </Field>
      <Field label={t("instagram")}>
        <Input value={form.instagram} onChange={(e) => set("instagram", e.target.value)} placeholder="@perusahaan" />
      </Field>
      <Field label={t("company_desc")}>
        <Input value={form.companyDesc} onChange={(e) => set("companyDesc", e.target.value)} />
      </Field>
      <Field label={t("company_logo")}>
        <Input type="file" accept="image/*" className="py-2" />
      </Field>

      <div className="border-t border-border pt-4">
        <p className="mb-3 text-sm font-medium text-foreground">{t("contact_info") || "Kontak Anda"}</p>
        <div className="space-y-4">
          <Field label={`${t("name")} *`}>
            <Input value={form.contactName} onChange={(e) => set("contactName", e.target.value)} placeholder="Nama Anda" />
          </Field>
          <Field label={`${t("email")} *`}>
            <Input value={form.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} type="email" placeholder="email@perusahaan.com" />
          </Field>
          <Field label={`${t("whatsapp")} / ${t("phone")} *`}>
            <Input value={form.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} inputMode="tel" placeholder="6281234567890" />
          </Field>
          <p className="text-xs text-muted-foreground">{t("contact_note") || "Digunakan untuk status persetujuan dan tautan kelola lowongan."}</p>
        </div>
      </div>
    </div>
  );
}