/**
 * Fast, zero-dependency server-side HTML sanitizer (< 0.2 ms CPU).
 *
 * Designed specifically for Cloudflare Workers (Free Tier - strict 10 ms CPU limit).
 * NEVER import `jsdom`, `linkedom`, or `sanitize-html` in server components or actions.
 *
 * This sanitizer executes on save/write. It strips:
 * - `<script>`, `<iframe>`, `<object>`, `<embed>`, `<style>`, `<form>`, `<input>`, `<button>`, `<textarea>`
 * - `on*` inline event attributes (e.g., onclick, onerror, onload)
 * - `javascript:`, `vbscript:`, and unvetted `data:` URLs in href and src
 */
export function fastSanitizeHtml(inputHtml: string): string {
  if (!inputHtml || typeof inputHtml !== "string") {
    return "";
  }

  let html = inputHtml;

  // 1. Strip script tags and their contents
  html = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script\s*>/gi, "");
  // Strip dangling/unclosed <script tags
  html = html.replace(/<script\b[^>]*>/gi, "");

  // 2. Strip style tags and contents
  html = html.replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style\s*>/gi, "");
  html = html.replace(/<style\b[^>]*>/gi, "");

  // 3. Strip iframe tags and contents
  html = html.replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe\s*>/gi, "");
  html = html.replace(/<iframe\b[^>]*>/gi, "");

  // 4. Strip object, embed, applet, meta, link, form, input, button, textarea tags
  html = html.replace(/<\/?(?:object|embed|applet|meta|link|form|input|button|textarea|base)\b[^>]*>/gi, "");

  // 5. Strip all on* event handler attributes (e.g. onclick, onerror, onload, onmouseover)
  // Handles: onclick="...", onclick='...', onclick=value
  html = html.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "");

  // 6. Strip javascript: and vbscript: URIs from attributes
  html = html.replace(
    /(href|src|xlink:href)\s*=\s*(?:["']\s*(?:javascript|vbscript):[^"']*["']|(?:javascript|vbscript):[^\s>]+)/gi,
    '$1="#"'
  );

  // 7. Strip data: URLs from href attributes (allow data:image/ in src for inline image previews if needed, but block dangerous data:text/html)
  html = html.replace(
    /href\s*=\s*(?:["']\s*data:[^"']*["']|data:[^\s>]+)/gi,
    'href="#"'
  );
  html = html.replace(
    /src\s*=\s*(?:["']\s*data:(?!image\/(?:png|jpe?g|webp|gif|svg\+xml))[^"']*["'])/gi,
    'src=""'
  );

  return html.trim();
}
