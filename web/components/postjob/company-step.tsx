"use client";

import { useState } from "react";
import { Check, Globe, Link2, Mail, MessageCircle, ShieldAlert } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { Input } from "@/components/ui/input";
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Err, CheckToggle } from "./form-fields";
import { ImageUpload } from "./image-upload";
import { WhatsAppPhoneInput } from "./whatsapp-phone-input";
import { isValidPhone } from "@/lib/phone";
import type { PostForm } from "./post-job-view";
import type { SetFn } from "./job-info-step";

function LogoUpload({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  return (
    <ImageUpload
      bucket="logos"
      value={value}
      onChange={onChange}
      maxMb={1}
      successText="Logo berhasil diunggah."
      hint="JPG, PNG, atau WebP · maks. 1 MB"
      removeLabel="Hapus logo"
    />
  );
}

const methods: { key: string; label: string; tKey: string; descKey: string; icon: typeof Globe }[] = [
  { key: "wa", label: "WhatsApp", tKey: "whatsapp", descKey: "apply_method_whatsapp_desc", icon: MessageCircle },
  { key: "email", label: "Email", tKey: "email", descKey: "apply_method_email_desc", icon: Mail },
  { key: "external", label: "External Link", tKey: "apply_method_external", descKey: "apply_method_external_desc", icon: Link2 },
  { key: "web", label: "Website / External", tKey: "apply_method_web", descKey: "apply_method_web_desc", icon: Globe },
];

export default function CompanyStep({
  form,
  set,
  showErrors,
}: {
  form: PostForm;
  set: SetFn;
  showErrors?: boolean;
}) {
  const { t } = useLang();


  /** When checked, the contact WhatsApp/Phone mirrors the application WhatsApp number. */
  const [sameAsApplication, setSameAsApplication] = useState(false);


  const emailOk = (v: string) => /.+@.+\..+/.test(v.trim());

  /** "web" selection opens a keep-link-safe warning that must be confirmed. */
  const [webWarnOpen, setWebWarnOpen] = useState(false);
  const confirmWebMethod = () => {
    if (!form.applyMethods.includes("web")) {
      set("applyMethods", [...form.applyMethods, "web"]);
    }
    setWebWarnOpen(false);
  };

  const toggleMethod = (m: string) => {
    const has = form.applyMethods.includes(m);
    if (m === "web" && !has) {
      setWebWarnOpen(true);
      return;
    }
    set(
      "applyMethods",
      has ? form.applyMethods.filter((x) => x !== m) : [...form.applyMethods, m]
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-medium text-foreground">{t("apply_methods")}</p>
        <div className="grid grid-cols-2 gap-2">
          {methods.map((m) => {
            const selected = form.applyMethods.includes(m.key);
            const Icon = m.icon;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => toggleMethod(m.key)}
                aria-pressed={selected}
                className={`relative rounded-xl border px-3 py-3 text-left transition-colors ${
                  selected
                    ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary"
                    : "border-border text-foreground hover:bg-secondary"
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <Icon className={`h-4 w-4 shrink-0 ${selected ? "text-primary" : "text-muted-foreground"}`} />
                  <span className={selected ? "text-primary" : ""}>{t(m.tKey) || m.label}</span>
                  {selected && (
                    <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className="mt-1 block text-xs leading-snug text-muted-foreground">{t(m.descKey)}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">{t("apply_methods_note")}</p>
        {showErrors && form.applyMethods.length === 0 && <Err>{t("err_apply_method")}</Err>}

        <Dialog open={webWarnOpen} onOpenChange={setWebWarnOpen}>
          <DialogHeader>
            <DialogTitle>
              <ShieldAlert className="mr-1.5 inline h-5 w-5 text-amber-500" />
              {t("apply_web_warning_title")}
            </DialogTitle>
          </DialogHeader>
          <p className="px-5 text-sm leading-relaxed text-muted-foreground">{t("apply_web_warning_body")}</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWebWarnOpen(false)}>
              {t("admin_cancel")}
            </Button>
            <Button onClick={confirmWebMethod}>
              <Check className="mr-1.5 h-4 w-4" />
              {t("apply_web_warning_confirm")}
            </Button>
          </DialogFooter>
        </Dialog>
      </div>

      {form.applyMethods.includes("web") && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
          <span className="font-semibold">{t("apply_web_warning_title")} </span>
          {t("manage_link_warning_body")}
        </div>
      )}

      {form.applyMethods.includes("wa") && (
        <Field label={t("whatsapp_number")}>
          <WhatsAppPhoneInput value={form.whatsapp} onChange={(full) => set("whatsapp", full)} />
          {showErrors && !isValidPhone(form.whatsapp) && <Err>{t("err_phone")}</Err>}
        </Field>
      )}
      {form.applyMethods.includes("email") && (
        <Field label={t("email")}>
          <Input value={form.email} onChange={(e) => set("email", e.target.value)} type="email" placeholder="hr@perusahaan.com" />
          {showErrors && !emailOk(form.email) && <Err>{t("err_email")}</Err>}
        </Field>
      )}

      {form.applyMethods.includes("external") && (
        <Field label={`${t("apply_method_external")} URL`}>
          <Input value={form.applyUrl} onChange={(e) => set("applyUrl", e.target.value)} type="url" placeholder="https://karier.perusahaan.com / glints.com / …" />
          {showErrors && !/^https?:\/\//.test(form.applyUrl.trim()) && <Err>{t("err_apply_url")}</Err>}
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
        <LogoUpload value={form.logoUrl} onChange={(url) => set("logoUrl", url)} />
      </Field>

      <div className="border-t border-border pt-4">
        <p className="mb-3 text-sm font-medium text-foreground">{t("contact_info") || "Kontak Anda"}</p>
        <div className="space-y-4">
          <Field label={`${t("name")} *`}>
            <Input value={form.contactName} onChange={(e) => set("contactName", e.target.value)} placeholder="Nama Anda" />
            {showErrors && !form.contactName.trim() && <Err>{t("err_required")}</Err>}
          </Field>
          <Field label={`${t("email")} *`}>
            <Input value={form.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} type="email" placeholder="email@perusahaan.com" />
            {showErrors && !emailOk(form.contactEmail) && <Err>{t("err_email")}</Err>}
          </Field>
          {form.applyMethods.includes("wa") && form.whatsapp.trim().length > 0 && (
            <CheckToggle
              label={t("whatsapp_same_as_application")}
              checked={sameAsApplication}
              onChange={(v) => {
                setSameAsApplication(v);
                if (v) set("contactPhone", form.whatsapp);
              }}
            />
          )}
          <Field label={`${t("whatsapp")} / ${t("phone")} *`}>
            <WhatsAppPhoneInput
              value={sameAsApplication ? form.whatsapp : form.contactPhone}
              onChange={(full) => {
                setSameAsApplication(false);
                set("contactPhone", full);
              }}
            />
            {showErrors && !isValidPhone(form.contactPhone) && <Err>{t("err_phone")}</Err>}
          </Field>
          <p className="text-xs text-muted-foreground">{t("contact_note") || "Digunakan untuk status persetujuan dan tautan kelola lowongan."}</p>
        </div>
      </div>
    </div>
  );
}