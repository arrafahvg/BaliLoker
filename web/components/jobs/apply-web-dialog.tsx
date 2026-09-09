"use client";

import { useRef, useState } from "react";
import { CheckCircle2, FileText, Loader2, XCircle } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { useTurnstileToken, TurnstileMount } from "@/components/ui/turnstile-widget";
import { Input, Textarea } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, Err } from "@/components/postjob/form-fields";

const CV_TYPES = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
const CV_MAX_BYTES = 5 * 1024 * 1024;


export default function ApplyWebDialog({
  jobSlug,
  jobTitle,
  open,
  onOpenChange,
}: {
  jobSlug: string;
  jobTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useLang();
  const turnstile = useTurnstileToken();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [progress, setProgress] = useState(0);
  const [verifyingTurnstile, setVerifyingTurnstile] = useState(false);
  const [error, setError] = useState("");

  const cvError = file
    ? !CV_TYPES.includes(file.type)
      ? t("err_cv_type")
      : file.size > CV_MAX_BYTES
        ? t("err_cv_size")
        : ""
    : "";

  const emailOk = email.trim() === "" || /.+@.+\..+/.test(email.trim());
  const phoneOk = phone.trim() === "" || phone.replace(/\D/g, "").length >= 9;
  // Email and WhatsApp are each optional — but at least ONE contact is required.
  const contactOk = email.trim() !== "" || phone.trim() !== "";

  const valid =
    name.trim().length >= 2 &&
    emailOk &&
    phoneOk &&
    contactOk &&
    file !== null &&
    !cvError;

    // Upload the CV + token, surfacing live progress. Returns the parsed result so
  // the caller can retry a transient TURNSTILE_FAILED with a fresh token.
  const submitOnce = (cv: File, turnstileToken: string): Promise<{ ok: boolean; error?: string }> =>
    new Promise((resolve) => {
      const body = new FormData();
      body.append("slug", jobSlug);
      body.append("fullName", name.trim());
      body.append("email", email.trim());
      body.append("phone", phone.trim());
      body.append("note", note.trim());
      body.append("cv", cv);
      body.append("turnstileToken", turnstileToken);

      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/apply");
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100));
      };
      xhr.onload = () => {
        try {
          const data = JSON.parse(xhr.responseText) as { ok?: boolean; error?: string };
          resolve({
            ok: xhr.status >= 200 && xhr.status < 300 && data.ok === true,
            error: data.error,
          });
        } catch {
          resolve({ ok: false, error: t("err_apply_failed") });
        }
      };
      xhr.onerror = () => resolve({ ok: false, error: t("err_apply_failed") });
      xhr.send(body);
    });

  const send = async () => {
    if (!valid || !file) return;
    const cvFile = file; // File (narrowed); lock it so retries stay typed.
    setPhase("sending");
    setError("");
    setProgress(0);

    // Fresh token at submit time — the dialog can stay open a long time while
    // the user writes a note / picks a CV, and Turnstile tokens expire in ~5 min.
    // getToken() now also WAITs for the script to load, so a slow connection
    // no longer sends an empty token (the root cause of intermittent failures).
    // Show the security-verification step while getToken() awaits the challenge
    // (slow/blocked networks can take a few seconds to load the Turnstile script).
    setVerifyingTurnstile(true);
    const turnstileToken = await turnstile.getToken();
    setVerifyingTurnstile(false);
    if (turnstile.enabled && !turnstileToken) {
      // Script failed to load / challenge timed out on a slow or blocked network.
      setPhase("error");
      setError(t("err_turnstile_failed"));
      return;
    }

    let result = await submitOnce(cvFile, turnstileToken ?? "");
    // One retry with a freshly-solved token to ride out a transient challenge
    // timeout or a token invalidated between solve and server verification.
    if (!result.ok && result.error === "TURNSTILE_FAILED" && turnstileToken) {
      setVerifyingTurnstile(true);
      const retryToken = await turnstile.getToken();
      setVerifyingTurnstile(false);
      setProgress(0);
      if (retryToken) {
        result = await submitOnce(cvFile, retryToken);
      }
    }

    if (result.ok) {
      setPhase("done");
    } else {
      setPhase("error");
      setError(result.error ?? t("err_apply_failed"));
    }
  };


  return (
    <>
      {/* Mounted outside the Dialog so the widget exists even while it's closed —
          otherwise the token can never be solved and submit fails TURNSTILE_FAILED. */}
      <TurnstileMount containerRef={turnstile.containerRef} />

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogHeader>
          <DialogTitle>{t("apply_web_title")}</DialogTitle>
          <p className="text-sm text-muted-foreground">{jobTitle}</p>
        </DialogHeader>

        {phase === "done" ? (
          <div className="flex flex-col items-center py-6 text-center">
            <CheckCircle2 className="h-12 w-12 text-emerald-500" />
            <h3 className="mt-3 font-heading text-lg font-bold">{t("apply_success_title")}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{t("apply_success_body")}</p>
            <Button className="mt-5" onClick={() => onOpenChange(false)}>
              OK
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <Field label={t("apply_name")} required>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("apply_name")} />
            </Field>
            <Field label={t("email")}>
              <Input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="nama@email.com" />
              {!emailOk && <Err>{t("err_email")}</Err>}
            </Field>
            <Field label={t("apply_phone")}>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="6281234567890" />
              {!phoneOk && <Err>{t("err_phone")}</Err>}
              <p className={`mt-1 text-xs ${contactOk ? "text-muted-foreground" : "text-destructive"}`}>
                {t("apply_contact_note")}
              </p>
            </Field>
            <Field label={t("apply_note")}>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} />
            </Field>
            <Field label={t("apply_cv")} required>
              <Input
                ref={fileRef}
                type="file"
                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="py-2"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
              {file && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <FileText className="h-3.5 w-3.5" />
                  {file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB
                </p>
              )}
              {cvError && <Err>{cvError}</Err>}
            </Field>

            {phase === "sending" && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                {verifyingTurnstile ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    {t("verifying_turnstile")}
                  </>
                ) : (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
                      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress}%` }} />
                    </div>
                    <span className="w-10 text-right font-medium">{progress}%</span>
                  </>
                )}
              </div>
            )}

            {phase === "error" && (
              <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
                <XCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button className="w-full" onClick={send} disabled={!valid || phase === "sending"}>
              {phase === "sending" ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
              {t("apply_submit")}
            </Button>
          </div>
        )}
      </Dialog>
    </>
  );
}
