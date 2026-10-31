import { RichHtml } from "@/components/ui/rich-html";
import { isRichHtml } from "@/lib/rich-text-view";
import { cn } from "@/lib/utils";

/**
 * The ONE renderer for a stored job/event description.
 *
 * A description is either rich HTML (written in the in-app editor) or plain
 * text (a job posted before rich editing existed, or a single paragraph the
 * employer never formatted). Rendering plain text as HTML collapses its line
 * breaks into one long line, so the two cases need different markup.
 *
 * Every surface that shows a description — the employer's preview step, the
 * admin moderation queue, the admin preview page and the public job page —
 * uses this component, so what one screen shows is exactly what the others
 * show. The plain-text branch keeps `whitespace-pre-line` (line breaks) and
 * the same `.richtext-content` typography as the rich branch, so the two look
 * identical apart from the markup itself.
 */
export function RichContent({ html, className }: { html: string; className?: string }) {
  const value = String(html ?? "");
  if (!value) return null;
  if (isRichHtml(value)) {
    return <RichHtml html={value} className={cn("richtext-content min-w-0 break-words", className)} />;
  }
  return (
    <p className={cn("richtext-content min-w-0 break-words whitespace-pre-wrap", className)}>
      {value}
    </p>
  );
}

export default RichContent;
