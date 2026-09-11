"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Forward, Mail, RotateCcw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BUILTIN_TEMPLATES,
  TEMPLATE_META,
  SAMPLE_VARS,
  renderPreview,
} from "@/lib/email/template-defaults";
import {
  resetEmailTemplateAction,
  saveEmailTemplateAction,
  sendEmailTemplateTestAction,
  type EmailTemplateResult,
} from "../../actions";
import type { EmailTemplateAdminRow } from "./page";

type Lang = "id" | "en";

interface EditorState {
  subjectId: string;
  subjectEn: string;
  bodyId: string;
  bodyEn: string;
  /** True when the form differs from what's persisted (DB row or built-in). */
  dirty: boolean;
}

/** Merge DB row + built-in: DB wins per column, built-in fills gaps. */
function initialState(row: EmailTemplateAdminRow | undefined, key: string): EditorState {
  const builtin = BUILTIN_TEMPLATES[key];
  return {
    subjectId: row?.subject_id?.trim() || builtin?.subjectId || "",
    subjectEn: row?.subject_en?.trim() || builtin?.subjectEn || "",
    bodyId: row?.body_id || builtin?.bodyId || "",
    bodyEn: row?.body_en || builtin?.bodyEn || "",
    dirty: false,
  };
}

export default function EmailTemplateEditor({ templates }: { templates: EmailTemplateAdminRow[] }) {
  const keys = useMemo(() => Object.keys(BUILTIN_TEMPLATES), []);
  const [activeKey, setActiveKey] = useState(keys[0] ?? "");
  const [activeLang, setActiveLang] = useState<Lang>("id");
  const [form, setForm] = useState<Record<string, EditorState>>(() => {
    const initial: Record<string, EditorState> = {};
    for (const key of keys) {
      const row = templates.find((t) => t.key === key);
      initial[key] = initialState(row, key);
    }
    return initial;
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState<EmailTemplateResult>({});

  const current = form[activeKey] ?? initialState(undefined, activeKey);
  const meta = TEMPLATE_META[activeKey];

  const patch = (patch: Partial<EditorState>) =>
    setForm((prev) => ({ ...prev, [activeKey]: { ...prev[activeKey], ...patch, dirty: true } }));

  /* Live preview is rendered client-side (no sanitize) for the trusted admin
     surface; the send path re-renders + sanitizes server-side. */
  const preview = renderPreview(
    { subjectId: current.subjectId, subjectEn: current.subjectEn, bodyId: current.bodyId, bodyEn: current.bodyEn },
    activeLang,
    SAMPLE_VARS
  );

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitState({});
    const fd = new FormData();
    fd.set("key", activeKey);
    fd.set("subject_id", current.subjectId);
    fd.set("subject_en", current.subjectEn);
    fd.set("body_id", current.bodyId);
    fd.set("body_en", current.bodyEn);
    const result = await saveEmailTemplateAction({}, fd);
    setSubmitState(result);
    setIsSubmitting(false);
    if (!result.error) setForm((prev) => ({ ...prev, [activeKey]: { ...prev[activeKey], dirty: false } }));
  };

  const handleReset = async () => {
    if (!confirm(`Reset "${meta.label}" to the built-in platform default? This deletes the saved DB row.`)) return;
    setIsSubmitting(true);
    setSubmitState({});
    const fd = new FormData();
    fd.set("key", activeKey);
    const result = await resetEmailTemplateAction({}, fd);
    setSubmitState(result);
    setIsSubmitting(false);
    if (result.success) {
      setForm((prev) => ({ ...prev, [activeKey]: initialState(undefined, activeKey) }));
    }
  };

  const handleTest = async () => {
    setIsSubmitting(true);
    setSubmitState({});
    const fd = new FormData();
    fd.set("key", activeKey);
    const result = await sendEmailTemplateTestAction({}, fd);
    setSubmitState(result);
    setIsSubmitting(false);
  };

  return (
    <>
      <header className="mb-6">
        <h1 className="font-heading text-2xl font-bold">Email Templates</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Edit the emails sent to job posters. Each template has bilingual subject and HTML body with{" "}
          <code className="rounded bg-secondary px-1 py-0.5 text-xs">{"{{placeholders}}"}</code>; every saved column
          overrides the built-in default, and an empty/missing row still sends the default.
        </p>
      </header>
{/* Template tabs */}
      <div className="mb-6 flex flex-wrap gap-2">
        {keys.map((key) => {
          const metaItem = TEMPLATE_META[key];
          const dirty = form[key]?.dirty;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                setActiveKey(key);
                setSubmitState({});
              }}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${
                activeKey === key ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-secondary text-muted-foreground"
              }`}
            >
              {metaItem.label}
              <Badge variant={dirty ? "secondary" : "outline"} className="ml-1">
                {dirty ? "Unsaved" : "Default"}
              </Badge>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSave}>
        <div className="rounded-2xl border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
            <div>
              <h2 className="font-heading text-lg font-bold">{meta.label}</h2>
              <p className="text-xs text-muted-foreground">{meta.description}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={handleTest} disabled={isSubmitting}>
                <Forward className="h-4 w-4" /> Send test email
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={handleReset} disabled={isSubmitting}>
                <RotateCcw className="h-4 w-4" /> Reset to default
              </Button>
            </div>
          </div>

          <div className="space-y-5 p-5">
            {/* Placeholders reference */}
            <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
              <span className="font-medium">Available placeholders:</span>{" "}
              {meta.placeholders.map((p) => (
                <code key={p} className="mx-0.5 rounded bg-secondary px-1 py-0.5">
                  {p}
                </code>
              ))}
            </div>

            {/* Language tabs */}
            <div className="inline-flex rounded-xl border border-border p-1">
              {(["id", "en"] as Lang[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setActiveLang(lang)}
                  className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${
                    activeLang === lang ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {lang === "id" ? "Bahasa Indonesia" : "English"}
                </button>
              ))}
            </div>
<div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
              {/* Editor column */}
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <label htmlFor={`email-subject-${activeKey}-${activeLang}`} className="block text-sm font-medium">
                    Email subject ({activeLang === "id" ? "Indonesian" : "English"})
                  </label>
                  <input
                    id={`email-subject-${activeKey}-${activeLang}`}
                    value={activeLang === "id" ? current.subjectId : current.subjectEn}
                    onChange={(e) => patch(activeLang === "id" ? { subjectId: e.target.value } : { subjectEn: e.target.value })}
                    required
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                    placeholder="Email subject with {{placeholders}}"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor={`email-body-${activeKey}-${activeLang}`} className="block text-sm font-medium">
                    Email body HTML ({activeLang === "id" ? "Indonesian" : "English"})
                  </label>
                  <textarea
                    id={`email-body-${activeKey}-${activeLang}`}
                    value={activeLang === "id" ? current.bodyId : current.bodyEn}
                    onChange={(e) => patch(activeLang === "id" ? { bodyId: e.target.value } : { bodyEn: e.target.value })}
                    required
                    rows={14}
                    className="w-full min-h-[260px] rounded-xl border border-input bg-background px-3 py-2 font-mono text-sm leading-relaxed"
                    placeholder="<p>Hello {{contact_name}},</p> …"
                  />
                </div>
              </div>

              {/* Live preview column */}
              <div className="rounded-xl border border-border bg-muted/40 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">Live preview (sample data)</p>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Mail className="h-3.5 w-3.5" />
                    Subject
                  </span>
                </div>
                <p className="mb-3 truncate rounded-lg bg-background px-3 py-2 text-sm font-medium">{preview.subject || "(empty)"}</p>
                <div
                  className="rounded-lg bg-background px-4 py-3 text-sm leading-relaxed [&_a]:text-primary [&_a]:underline"
                  dangerouslySetInnerHTML={{ __html: preview.html || "(empty)" }}
                />
              </div>
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <p className="text-xs text-muted-foreground">
                The management link <code className="rounded bg-secondary px-1 py-0.5">{"{{manage_url}}"}</code> is
                security-sensitive — be cautious editing the note about not sharing it.
              </p>
              <div className="flex items-center gap-3">
                {submitState.error && <p className="text-sm text-destructive">{submitState.error}</p>}
                {submitState.success && <p className="text-sm text-emerald-700">{submitState.success}</p>}
                <Button type="submit" disabled={isSubmitting} className="gap-2">
                  <Save className="h-4 w-4" />
                  {isSubmitting ? "Saving..." : `Save ${meta.label}`}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </form>

      <p className="mt-4 flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
        <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Emails are sent immediately when a job is submitted and on payment settlement. Saved templates apply to upcoming
        sends; the subject shown here is also recorded on each queued notification for reference.
      </p>
    </>
  );
}