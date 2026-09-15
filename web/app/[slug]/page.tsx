import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SITE_NAME, absoluteUrl } from "@/lib/seo";

// CMS content can change, so render dynamically
export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: page, error } = await supabase
    .from("cms_pages")
    .select("title_id, title_en, body_id, body_en")
    .eq("slug", slug)
    .eq("is_published", true)
    .single();

  // 404 from generateMetadata so the HTTP status is real (the app shell in
  // app/loading.tsx has already been streamed by the time the page body runs).
  if (error || !page) notFound();

  const locale = slug.startsWith("en/") ? "en" : "id";
  const title = locale === "en" ? page.title_en || page.title_id : page.title_id;

  const description = locale === "en" ? page.body_en?.slice(0, 160) : page.body_id?.slice(0, 160);
  return {
    title: `${title} — BaliKerja`,
    description,
    alternates: { canonical: `/${slug}` },
    openGraph: { title, description, type: "article", siteName: SITE_NAME, locale, url: absoluteUrl(`/${slug}`) },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: true, follow: true },
  };
}

export default async function CmsPage({ params }: PageProps) {
  const { slug } = await params;

  const supabase = await createClient();
  const { data: page, error } = await supabase
    .from("cms_pages")
    .select("slug, title_id, title_en, body_id, body_en, is_published")
    .eq("slug", slug)
    .eq("is_published", true)
    .single();

  if (error || !page) {
    notFound();
  }

  const locale = slug.startsWith("en/") ? "en" : "id";
  const title = locale === "en" ? page.title_en || page.title_id : page.title_id;
  const body = locale === "en" ? page.body_en || page.body_id : page.body_id;

  return (
    <main className="min-h-screen bg-background">
      <div className="container-page py-12 lg:py-16">
        <article className="max-w-3xl mx-auto">
          <header className="mb-8">
            <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          </header>
          <div className="prose prose-lg max-w-none text-foreground">
            <div dangerouslySetInnerHTML={{ __html: body || "" }} />
          </div>
        </article>
      </div>
    </main>
  );
}
