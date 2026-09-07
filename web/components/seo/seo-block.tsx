/**
 * Server-renderable SEO content block (§73): visible, indexable intro copy
 * with internal links. Rendered above the job grid on category/location
 * landing pages. Content is passed in as plain strings (bilingual-safe).
 */
export default function SeoBlock({
  title,
  paragraphs,
  linksTitle,
  links,
}: {
  title: string;
  paragraphs: string[];
  linksTitle?: string;
  links?: { href: string; label: string }[];
}) {
  if (!paragraphs.length) return null;
  return (
    <section className="mb-8 rounded-2xl border border-border bg-card p-5" aria-label="Informasi">
      <h1 className="font-heading text-xl font-bold text-foreground">{title}</h1>
      <div className="mt-3 space-y-2">
        {paragraphs.map((p, i) => (
          <p key={i} className="text-sm leading-relaxed text-muted-foreground">{p}</p>
        ))}
      </div>
      {links && links.length > 0 && (
        <div className="mt-4">
          {linksTitle && <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{linksTitle}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
              >
                {l.label}
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}