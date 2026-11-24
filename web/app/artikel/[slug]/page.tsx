import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ChevronRight, Calendar, Clock, User, ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import ArticleShareButton from "@/components/articles/article-share-button";
import {
  getArticleBySlug,
  getRelatedArticles,
  getPublishedArticleSlugs,
} from "@/lib/repositories/articles";
import ArticleCtaBanner from "@/components/articles/article-cta-banner";
import ArticleCard from "@/components/articles/article-card";
import { absoluteUrl } from "@/lib/seo";

export const revalidate = 3600;

interface ArticleDetailPageProps {
  params: Promise<{ slug: string }>;
}

/**
 * Prerender all published articles at build time.
 * OpenNext caches rendered HTML/RSC in the R2 incremental cache bucket.
 */
export async function generateStaticParams(): Promise<{ slug: string }[]> {
  try {
    const articles = await getPublishedArticleSlugs();
    return articles.map((a) => ({ slug: a.slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: ArticleDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    return {
      title: "Artikel Tidak Ditemukan | BaliKerja",
      description: "Artikel yang Anda cari tidak ditemukan atau telah dipindahkan.",
    };
  }

  const title = article.seo_title || `${article.title} | BaliKerja`;
  const description =
    article.seo_description ||
    article.excerpt ||
    `Baca artikel ${article.title} seputar tips karir dan loker Bali di BaliKerja.`;

  const canonicalUrl = absoluteUrl(`/artikel/${article.slug}`);
  const ogImages = article.cover_image_url
    ? [
        {
          url: article.cover_image_url,
          alt: article.cover_image_alt || article.title,
        },
      ]
    : undefined;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: "BaliKerja",
      locale: "id_ID",
      type: "article",
      publishedTime: article.published_at || undefined,
      modifiedTime: article.updated_at || undefined,
      authors: [article.author_name],
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: article.cover_image_url ? [article.cover_image_url] : undefined,
    },
  };
}

export default async function ArticleDetailPage({ params }: ArticleDetailPageProps) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);

  if (!article) {
    notFound();
  }

  // Lean database query: fetches related articles selecting summary columns only
  const relatedArticles = await getRelatedArticles(article.slug, article.category, 3);

  const formattedDate = article.published_at
    ? new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(article.published_at))
    : null;

  const articleUrl = absoluteUrl(`/artikel/${article.slug}`);

  // Article JSON-LD Structured Data (schema.org/Article)
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.excerpt || article.seo_description || article.title,
    image: article.cover_image_url ? [article.cover_image_url] : [],
    datePublished: article.published_at || article.created_at,
    dateModified: article.updated_at || article.published_at || article.created_at,
    author: {
      "@type": "Person",
      name: article.author_name || "Tim BaliKerja",
    },
    publisher: {
      "@type": "Organization",
      name: "BaliKerja",
      url: absoluteUrl("/"),
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl("/logo.png"),
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": absoluteUrl(`/artikel/${article.slug}`),
    },
  };

  return (
    <article className="min-h-screen pb-20">
      {/* Schema.org Article Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />

      {/* Breadcrumbs Header */}
      <div className="border-b border-border/70 bg-secondary/20 py-4">
        <div className="container-page max-w-4xl">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground overflow-x-auto no-scrollbar py-0.5">
            <Link href="/" className="hover:text-primary transition-colors shrink-0">
              Beranda
            </Link>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
            <Link href="/artikel" className="hover:text-primary transition-colors shrink-0">
              Artikel
            </Link>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
            <span className="text-foreground font-medium truncate max-w-[200px] sm:max-w-md">
              {article.title}
            </span>
          </nav>
        </div>
      </div>

      {/* Main Single Column Container (max-w-3xl) */}
      <main className="container-page max-w-3xl pt-8 sm:pt-12">
        {/* Back Link */}
        <Link
          href="/artikel"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-primary transition-colors mb-6"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Semua Artikel
        </Link>

        {/* Header Block */}
        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-primary/95 text-primary-foreground font-semibold shadow-sm">
              {article.category}
            </Badge>
          </div>

          <h1 className="font-heading text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl md:text-4xl leading-tight">
            {article.title}
          </h1>

          {article.excerpt && (
            <p className="text-base text-muted-foreground sm:text-lg leading-relaxed">
              {article.excerpt}
            </p>
          )}

          {/* Metadata Row */}
          <div className="flex flex-wrap items-center gap-4 border-y border-border/80 py-3 text-xs sm:text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              <User className="h-4 w-4 text-primary" />
              {article.author_name}
            </span>
            {formattedDate && (
              <span className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-primary" />
                {formattedDate}
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-primary" />
              {article.reading_time_minutes} menit baca
            </span>
          </div>

          {/* Share action: WhatsApp / social link preview uses the OG metadata below */} 
          <div className="mt-4 flex justify-end">
            <ArticleShareButton url={articleUrl} title={article.title} description={article.excerpt || undefined} />
          </div>
        </header>

        {/* Cover Image */}
        {article.cover_image_url && (
          <div className="relative mt-8 aspect-[16/9] w-full overflow-hidden rounded-2xl border border-border shadow-sm">
            <Image
              src={article.cover_image_url}
              alt={article.cover_image_alt || article.title}
              fill
              priority
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 768px"
            />
          </div>
        )}

        {/* Article Body: Render pre-sanitized content directly with zero server runtime parsing */}
        <div
          className="prose prose-lg prose-neutral max-w-none mt-10 text-foreground prose-headings:font-heading prose-headings:text-foreground prose-a:text-primary prose-a:underline hover:prose-a:text-primary/80 prose-img:rounded-2xl prose-blockquote:border-l-primary prose-blockquote:text-muted-foreground leading-relaxed"
          dangerouslySetInnerHTML={{ __html: article.content_html }}
        />

        {/* Bottom CTA Banner */}
        <div className="mt-14">
          <ArticleCtaBanner />
        </div>

        {/* Related Articles Section */}
        {relatedArticles.length > 0 && (
          <section className="mt-16 border-t border-border/80 pt-10">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="font-heading text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  Artikel Terkait
                </h2>
                <p className="text-xs text-muted-foreground sm:text-sm">
                  Rekomendasi bacaan lain seputar {article.category}.
                </p>
              </div>
              <Link
                href={`/artikel?kategori=${encodeURIComponent(article.category)}`}
                className="text-xs font-semibold text-primary hover:underline hidden sm:inline-block"
              >
                Lihat Lainnya
              </Link>
            </div>

            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {relatedArticles.map((rel) => (
                <ArticleCard key={rel.id} article={rel} />
              ))}
            </div>
          </section>
        )}
      </main>
    </article>
  );
}
