import "server-only";
import sanitizeHtml from "sanitize-html";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  BUILTIN_TEMPLATES,
  fillVars,
  htmlToText,
  type EmailTemplate,
  type RenderedEmail,
  type TemplateVars,
} from "@/lib/email/template-defaults";

/**
 * Server-side email template resolution + rendering (spec §37, §63).
 * Templates live in the `email_templates` table (key → subject/body per
 * language, HTML with {{placeholders}}); every template has a built-in
 * fallback in `template-defaults.ts` so a missing/empty DB row can never
 * break a send.
 */

export type { EmailTemplate, RenderedEmail, TemplateVars };
export { BUILTIN_TEMPLATES };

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
  const pick = (primary: string, secondary: string) => (primary.trim() ? primary : secondary);
  const withVars = (s: string) => fillVars(s, vars).replace(/\{\{[^}]*\}\}/g, "");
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