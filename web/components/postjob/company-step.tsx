"use client";

import { useRef, useState } from "react";
import { Check, CheckCircle2, Globe, Link2, Loader2, Mail, MessageCircle, ShieldAlert, XCircle } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { Input } from "@/components/ui/input";
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Err } from "./form-fields";
import type { PostForm } from "./post-job-view";
import type { SetFn } from "./job-info-step";

type UploadState =
  | { phase: "idle" }
  | { phase: "uploading"; progress: number }
  | { phase: "done"; url: string }
  | { phase: "error"; message: string };

function LogoUpload({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<UploadState>(value ? { phase: "done", url: value } : { phase: "idle" });

  const startUpload = (file: File) => {
    // Client-side pre-checks for fast feedback (server re-validates).
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setState({ phase: "error", message: "Format tidak didukung. Gunakan JPG, PNG, atau WebP." });
      return;
    }
    if (file.size > 1 * 1024 * 1024) {
      setState({ phase: "error", message: "Ukuran file maksimal 1 MB." });
      return;
    }

    setState({ phase: "uploading", progress: 0 });
    const body = new FormData();
    body.append("file", file);
    body.append("bucket", "logos");

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        setState({ phase: "uploading", progress: Math.round((e.loaded / e.total) * 100) });
      }
    };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText) as { url?: string; error?: string };
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          onChange(data.url);
          setState({ phase: "done", url: data.url });
        } else {
          setState({ phase: "error", message: data.error ?? "Upload gagal." });
        }
      } catch {
        setState({ phase: "error", message: "Upload gagal." });
      }
    };
    xhr.onerror = () => setState({ phase: "error", message: "Koneksi gagal saat mengunggah." });
    xhr.send(body);
  };

  return (
    <div className="space-y-2">
      <Input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="py-2"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) startUpload(file);
        }}
      />

      {state.phase === "uploading" && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${state.progress}%` }}
            />
          </div>
          <span className="w-10 text-right font-medium">{state.progress}%</span>
        </div>
      )}

      {state.phase === "done" && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Logo berhasil diunggah.</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={state.url} alt="Logo preview" className="ml-auto h-8 w-8 rounded object-cover" />
        </div>
      )}

      {state.phase === "error" && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
          <XCircle className="h-4 w-4 shrink-0" />
          <span>{state.message}</span>
          <button
            type="button"
            className="ml-auto font-medium underline"
            onClick={() => {
              setState({ phase: "idle" });
              inputRef.current?.click();
            }}
          >
            Coba lagi
          </button>
        </div>
      )}
      <p className="text-xs text-muted-foreground">JPG, PNG, atau WebP · maks. 1 MB</p>
    </div>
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

  const emailOk = (v: string) => /.+@.+\..+/.test(v.trim());
  const phoneOk = (v: string) => v.replace(/\D/g, "").length >= 9;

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
        <Field label={`${t("whatsapp")} (62...)`}>
          <Input value={form.whatsapp} onChange={(e) => set("whatsapp", e.target.value)} placeholder="6281234567890" inputMode="tel" />
          {showErrors && !phoneOk(form.whatsapp) && <Err>{t("err_phone")}</Err>}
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
          <Field label={`${t("whatsapp")} / ${t("phone")} *`}>
            <Input value={form.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} inputMode="tel" placeholder="6281234567890" />
            {showErrors && !phoneOk(form.contactPhone) && <Err>{t("err_phone")}</Err>}
          </Field>
          <p className="text-xs text-muted-foreground">{t("contact_note") || "Digunakan untuk status persetujuan dan tautan kelola lowongan."}</p>
        </div>
      </div>
    </div>
  );
}