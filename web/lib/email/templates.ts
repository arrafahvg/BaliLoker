import "server-only";
import sanitizeHtml from "sanitize-html";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * Bilingual email templates (spec §37, §63 — "editable email templates through
 * CMS"). Templates live in the `email_templates` table (key → subject/body per
 * language, body HTML with {{placeholders}}). Every template has a built-in
 * fallback here so a missing/empty DB row can never break a send.
 */

export type TemplateVars = Record<string, string>;

export interface EmailTemplate {
  subjectId: string;
  subjectEn: string;
  bodyId: string;
  bodyEn: string;
}

/** Rendered result — html is sanitized (admin-editable source). */
export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

/* ---------------------------------------------------------------------------
 * Built-in default: job_manage_link (§37 — the private manage URL is the
 * employer's only credential; emailed so it is not lost when the tab closes).
 * ------------------------------------------------------------------------- */
export const BUILTIN_TEMPLATES: Record<string, EmailTemplate> = {
  job_manage_link: {
    subjectId: "Lowongan \"{{job_title}}\" berhasil dibuat — tautan kelola Anda",
    subjectEn: "Your job \"{{job_title}}\" was created — your management link",
    bodyId: `<p>Halo {{contact_name}},</p>
<p>Lowongan Anda <strong>{{job_title}}</strong> telah dibuat di {{site_name}}. Simpan tautan rahasia di bawah — ini adalah <strong>satu-satunya</strong> cara untuk mengelola lowongan dan melihat data pelamar:</p>
<p><a href="{{manage_url}}">{{manage_url}}</a></p>
<p><strong>Perhatian:</strong> siapa pun yang memiliki tautan ini dapat melihat data pelamar. Jangan bagikan ke siapa pun. Tautan ini juga dikirim ke email ini agar tidak hilang.</p>
<p>Terima kasih,<br />Tim {{site_name}}</p>`,
    bodyEn: `<p>Hello {{contact_name}},</p>
<p>Your job <strong>{{job_title}}</strong> has been created on {{site_name}}. Keep the secret link below — it is the <strong>only</strong> way to manage the listing and view applicant data:</p>
<p><a href="{{manage_url}}">{{manage_url}}</a></p>
<p><strong>Caution:</strong> anyone holding this link can see applicant data. Do not share it with anyone. It was also emailed here so it is not lost.</p>
<p>Thank you,<br />The {{site_name}} Team</p>`,
  },
};

/** Email bodies are admin-editable HTML — sanitize before sending. */
function sanitizeEmailHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "strong", "em", "u", "a", "ul", "ol", "li", "h1", "h2", "h3",
      "blockquote", "span", "div", "table", "thead", "tbody", "tr", "td", "th", "hr",
    ],
    allowedAttributes: {
      a: ["href", "title", "target", "rel"],
      span: ["style"],
      td: ["align"],
      th: ["align"],
    },
    allowedSchemes: ["http", "https", "mailto"],
  });
}

function fillVars(input: string, vars: TemplateVars): string {
  return input.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key: string) =>
    key in vars ? vars[key] : match
  );
}

function htmlToText(html: string): string {
  return sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
    .replace(/\s+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Resolve the template for `key`: DB row (admin-editable) when present,
 * otherwise the built-in default (per column, so partial DB rows still work).
 */
export async function resolveTemplate(key: string): Promise<EmailTemplate> {
  const fallback = BUILTIN_TEMPLATES[key];
  try {
    const { data } = await supabaseAdmin
      .from("email_templates")
      .select("subject_id, subject_en, body_id, body_en")
      .eq("key", key)
      .maybeSingle();
    if (data) {
      return {
        subjectId: data.subject_id || fallback?.subjectId || "",
        subjectEn: data.subject_en || fallback?.subjectEn || "",
        bodyId: data.body_id || fallback?.bodyId || "",
        bodyEn: data.body_en || fallback?.bodyEn || "",
      };
    }
  } catch {
    // DB hiccup → built-in fallback keeps the send path alive.
  }
  return fallback ?? { subjectId: "", subjectEn: "", bodyId: "", bodyEn: "" };
}

/** Render a resolved template with {{vars}} → subject/html/text. Falls back to the other language when the chosen one is empty. */
export function renderEmail(template: EmailTemplate, lang: "id" | "en", vars: TemplateVars): RenderedEmail {
  const withVars = (s: string) => fillVars(s, vars).replace(/\{\{[^}]*\}\}/g, "");
  const pick = (primary: string, secondary: string) => (primary.trim() ? primary : secondary);
  const subject = withVars(pick(
    lang === "id" ? template.subjectId : template.subjectEn,
    lang === "id" ? template.subjectEn : template.subjectId
  )).trim();
  const html = sanitizeEmailHtml(withVars(pick(
    lang === "id" ? template.bodyId : template.bodyEn,
    lang === "id" ? template.bodyEn : template.bodyId
  )));
  return { subject, html, text: htmlToText(html) };
}

/** Convenience: resolve + render in one step. */
export async function buildEmail(
  key: string,
  lang: "id" | "en",
  vars: TemplateVars
): Promise<RenderedEmail> {
  return renderEmail(await resolveTemplate(key), lang, vars);
}