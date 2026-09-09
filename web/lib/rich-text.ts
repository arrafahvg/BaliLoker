import sanitizeHtml from "sanitize-html";

import "server-only";

/**
 * Shared sanitizer for limited-format user HTML (spec §44 XSS).
 *
 * Source of truth for every rich-text surface: the job description
 * (employer post + manage edit) and the CMS announcement marquee. All
 * render sites use the same sanitized output, so the editor, the preview
 * step and the live listing always show identical formatting.
 *
 * `sanitize-html` runs on a bundled parser (htmlparser2) — no DOM is
 * required, so this file is safe to import from API routes, server actions
 * and (read-only) server components.
 */

/** Formatting supported by the in-app editors. */
export const RICH_TEXT_TAGS = [
  "p", "br", "strong", "b", "em", "i", "u", "s", "strike", "del",
  "ul", "ol", "li", "blockquote", "a", "h3", "h4",
] as const;

const BASE_OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [...RICH_TEXT_TAGS, "span"],
  allowedAttributes: {
    a: ["href", "target", "rel"],
    // `data-*` + class hooks inserted by the editors themselves (task-list
    // indentation). All client-supplied style/script/event attributes are
    // stripped; see docPasteClass below.
    li: ["data-list", "data-indent", "data-checked", "data-unchecked"],
    span: ["data-mention"],
    ul: ["data-type"],
    ol: ["data-type"],
    p: ["data-indent"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesAppliedToAttributes: ["href"],
  allowProtocolRelative: false,
  enforceHtmlBoundary: true,
};

export interface RichTextSanitizeResult {
  html: string;
  /** Visible character count (tags excluded) — used for length validation. */
  textLength: number;
}

/**
 * Normalize pasted office/ChatGPT markup to the supported tag set:
 * TipTap/markdown exporters emit data-* hooks; Google Docs ships
 * class-heavy spans. Only the listed trust-safe hooks survive the sanitize
 * pass below (custom transformTags), everything else collapses to text.
 */
export function sanitizeRichText(raw: string, inlineOnly = false): RichTextSanitizeResult {
  const normalized = String(raw ?? "").replace(/\u0000/g, "");
  const html = sanitizeHtml(normalized, {
    ...BASE_OPTIONS,
    allowedTags: inlineOnly ? ["strong", "b", "em", "i", "u", "s", "strike", "del", "a", "span"] : BASE_OPTIONS.allowedTags,
    transformTags: {
      // Collapse exotic structure into paragraphs; lose nothing readable.
      div: "p",
      section: "p",
      article: "p",
      header: "p",
      footer: "p",
      h1: "h3",
      h2: "h3",
      h5: "h4",
      h6: "h4",
      pre: "blockquote",
      // Office list hacks
      span: (tagName, attribs) => {
        void tagName;
        return { tagName: "span", attribs };
      },
    },
    parser: { decodeEntities: true },
  });
  const textLength = sanitizeHtml(normalized, {
    allowedTags: [],
    allowedAttributes: {},
  }).trim().length;
  return { html: html.trim(), textLength };
}

/**
 * Validate sanitized rich content against min/max *visible* character
 * budgets and return the clean HTML or a short error code.
 */
export function validateRichText(
  sanitized: RichTextSanitizeResult,
  min: number,
  max: number,
): { ok: true; html: string } | { ok: false; code: string } {
  if (sanitized.html.length > max) return { ok: false, code: "RICH_TEXT_TOO_LONG" };
  if (sanitized.textLength < min) return { ok: false, code: "RICH_TEXT_TOO_SHORT" };
  if (!sanitized.html) return { ok: false, code: "RICH_TEXT_EMPTY" };
  return { ok: true, html: sanitized.html };
}