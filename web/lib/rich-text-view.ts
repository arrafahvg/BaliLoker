/**
 * Client-safe helpers for rendering stored rich text.
 *
 * `lib/rich-text.ts` is the SERVER-side sanitizer (it imports `sanitize-html`
 * and is marked `server-only`), so it cannot be shared with the client
 * components that display the stored HTML. This module holds the pure
 * detection helper both sides need.
 *
 * Why it exists: the same job description is rendered in four places — the
 * employer's preview step, the admin moderation queue, the admin preview page
 * and the public job page. Each one used to decide "rich HTML or plain text"
 * on its own, so the same description could look different from screen to
 * screen. ONE rule, used everywhere, is the only way they can match.
 */

/**
 * True when a stored description is rich HTML produced by the in-app editor.
 *
 * A description saved before rich editing (or written as a single plain
 * paragraph) holds no markup at all and must keep its line breaks — rendering
 * it as HTML would collapse every newline into a space.
 */
export function isRichHtml(value: string): boolean {
  return /<[a-z][\s>]/i.test(String(value ?? ""));
}
