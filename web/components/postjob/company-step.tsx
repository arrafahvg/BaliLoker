"use client";

import { useRef, useState } from "react";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { Input } from "@/components/ui/input";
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

const methods: { key: string; label: string; tKey: string }[] = [
  { key: "wa", label: "WhatsApp", tKey: "whatsapp" },
  { key: "email", label: "Email", tKey: "email" },
  { key: "url", label: "Website / External", tKey: "apply_via_web" },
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
        {showErrors && form.applyMethods.length === 0 && <Err>{t("err_apply_method")}</Err>}
      </div>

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