import React from "react";
import { useLang } from "@/i18n/LanguageContext";
import { Field, Select, inputCls } from "./JobInfoStep";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Upload } from "lucide-react";

export default function CompanyStep({ form, set }) {
  const { t } = useLang();
  return (
    <div className="space-y-5">
      <Field label={t("company_logo")}>
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-secondary/30 px-4 py-6 text-center transition-colors hover:border-primary">
          <Upload className="h-6 w-6 text-muted-foreground" />
          <span className="mt-2 text-sm font-medium text-foreground">{t("company_logo")}</span>
          <span className="text-xs text-muted-foreground">PNG/JPG · max 2MB</span>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => set("logoFile", e.target.files?.[0]?.name || "")} />
        </label>
        {form.logoFile && <p className="mt-1.5 text-xs text-primary">{form.logoFile}</p>}
      </Field>
      <Field label={t("company_desc")}>
        <Textarea value={form.companyDesc} onChange={(e) => set("companyDesc", e.target.value)} rows={3} placeholder={t("company_desc")} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("website")}>
          <Input value={form.website} onChange={(e) => set("website", e.target.value)} placeholder="https://" className={inputCls} />
        </Field>
        <Field label={t("instagram")}>
          <Input value={form.instagram} onChange={(e) => set("instagram", e.target.value)} placeholder="@username" className={inputCls} />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label={t("whatsapp")}>
          <Input value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} placeholder="6281234567890" className={inputCls} />
        </Field>
        <Field label={t("email")}>
          <Input type="email" value={form.email} onChange={(e) => set("email", e.target.value)} placeholder="hr@perusahaan.com" className={inputCls} />
        </Field>
      </div>

      <Field label={t("apply_methods")}>
        <div className="space-y-2.5">
          {[
            { key: "wa", label: "WhatsApp" },
            { key: "email", label: "Email" },
            { key: "url", label: "External URL" },
          ].map((m) => (
            <label key={m.key} className="flex items-center gap-2.5 text-sm text-foreground">
              <input
                type="checkbox"
                checked={form.applyMethods.includes(m.key)}
                onChange={(e) =>
                  set("applyMethods", e.target.checked ? [...form.applyMethods, m.key] : form.applyMethods.filter((k) => k !== m.key))
                }
                className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
              />
              {m.label}
            </label>
          ))}
        </div>
      </Field>
    </div>
  );
}