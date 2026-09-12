/**
 * Renders a <script type="application/ld+json"> block from a plain object.
 *
 * Keeps every structured-data injection consistent and SSR-safe across pages
 * (homepage WebSite/Organization, BreadcrumbList, ItemList, JobPosting, …).
 */
export default function JsonLd({ data }: { data: object | object[] }) {
  return (
    // The object is built server-side only, so this is safe to inline.
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
