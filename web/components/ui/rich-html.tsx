export function RichHtml({ html, className }: { html: string; className?: string }) {
  return <div className={className ?? "richtext-content"} dangerouslySetInnerHTML={{ __html: html }} />;
}

export default RichHtml;