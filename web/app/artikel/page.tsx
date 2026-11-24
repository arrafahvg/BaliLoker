import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Sparkles, ChevronLeft, ChevronRight } from "lucide-react";
import { getPublishedArticles } from "@/lib/repositories/articles";
import { ARTICLE_CATEGORIES } from "@/lib/articles/slug";
import ArticleCard from "@/components/articles/article-card";
import { absoluteUrl } from "@/lib/seo";

export const revalidate = 3600;

const ITEMS_PER_PAGE = 9;

interface ArtikelPageProps {
  searchParams: Promise<{ kategori?: string; page?: string }>;
}

export async function generateMetadata({
  searchParams,
}: ArtikelPageProps): Promise<Metadata> {
  const params = await searchParams;
  const activeCategory = params.kategori;

  const baseTitle = activeCategory
    ? `Artikel ${activeCategory} | Tips Karir & Loker BaliKerja`
    : "Artikel & Tips Karir Bali | Panduan Kerja & CV BaliKerja";

  const description =
    "Kumpulan artikel panduan karir, tips membuat CV, persiapan wawancara kerja hotel & resort, serta info bursa kerja terkini di seluruh Bali.";

  const canonicalUrl = activeCategory
    ? absoluteUrl(`/artikel?kategori=${encodeURIComponent(activeCategory)}`)
    : absoluteUrl("/artikel");

  return {
    title: baseTitle,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: baseTitle,
      description,
      url: canonicalUrl,
      siteName: "BaliKerja",
      locale: "id_ID",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: baseTitle,
      description,
    },
  };
}

export default async function ArtikelIndexPage({ searchParams }: ArtikelPageProps) {
  const params = await searchParams;
  const selectedCategory = params.kategori || "Semua";
  const currentPage = Math.max(1, Number(params.page) || 1);
  const offset = (currentPage - 1) * ITEMS_PER_PAGE;

  const { articles, total } = await getPublishedArticles({
    category: selectedCategory,
    limit: ITEMS_PER_PAGE,
    offset,
  });

  const totalPages = Math.ceil(total / ITEMS_PER_PAGE);

  // If on first page and "Semua" category, highlight the first article as Hero
  const showHero = currentPage === 1 && selectedCategory === "Semua" && articles.length > 0;
  const heroArticle = showHero ? articles[0] : null;
  const gridArticles = showHero ? articles.slice(1) : articles;

  const categories = ["Semua", ...ARTICLE_CATEGORIES];

  return (
    <div className="min-h-screen pb-16">
      {/* Editorial Header */}
      <section className="relative isolate overflow-hidden border-b border-border/80 bg-gradient-to-b from-secondary/40 via-secondary/15 to-transparent py-12 sm:py-16">
        <div className="container-page relative z-10 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary mb-4">
            <Sparkles className="h-3.5 w-3.5" />
            Wawasan & Panduan Karir
          </div>
          <h1 className="font-heading text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            Artikel & Tips Karir Bali
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base leading-relaxed">
            Panduan lengkap mencari kerja di Bali: strategi CV profesional, tips interview perhotelan, hingga tren rekrutmen terkini.
          </p>

          {/* Category Filter Pills */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
            {categories.map((cat) => {
              const isActive = selectedCategory === cat;
              const href =
                cat === "Semua" ? "/artikel" : `/artikel?kategori=${encodeURIComponent(cat)}`;
              return (
                <Link
                  key={cat}
                  href={href}
                  className={`rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition-all ${
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm font-semibold"
                      : "bg-card border border-border/80 text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  {cat}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="container-page mt-8 sm:mt-12 space-y-10">
        {articles.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card/60 p-12 text-center sm:p-16">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-4">
              <BookOpen className="h-8 w-8 stroke-[1.5]" />
            </div>
            <h2 className="font-heading text-lg font-semibold text-foreground sm:text-xl">
              Belum Ada Artikel di Kategori Ini
            </h2>
            <p className="mt-2 text-sm text-muted-foreground max-w-md">
              Artikel informatif untuk kategori ini sedang disiapkan oleh tim redaksi BaliKerja.
              Silakan periksa kategori lain atau kembali beberapa saat lagi.
            </p>
            <Link
              href="/artikel"
              className="mt-6 rounded-xl bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm"
            >
              Lihat Semua Artikel
            </Link>
          </div>
        ) : (
          <>
            {/* Hero Card for Latest Article */}
            {heroArticle && (
              <div className="mb-10">
                <ArticleCard article={heroArticle} isHero={true} />
              </div>
            )}

            {/* Articles Grid */}
            {gridArticles.length > 0 && (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {gridArticles.map((article) => (
                  <ArticleCard key={article.id} article={article} />
                ))}
              </div>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 pt-6">
                {currentPage > 1 && (
                  <Link
                    href={`/artikel?${new URLSearchParams({
                      ...(selectedCategory !== "Semua" ? { kategori: selectedCategory } : {}),
                      page: String(currentPage - 1),
                    }).toString()}`}
                    className="flex h-10 items-center gap-1 rounded-xl border border-border bg-card px-3 text-xs sm:text-sm font-medium text-foreground hover:bg-secondary transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Sebelumnya
                  </Link>
                )}

                <div className="flex items-center gap-1 px-2 text-xs sm:text-sm text-muted-foreground">
                  Halaman <span className="font-semibold text-foreground">{currentPage}</span> dari{" "}
                  <span className="font-semibold text-foreground">{totalPages}</span>
                </div>

                {currentPage < totalPages && (
                  <Link
                    href={`/artikel?${new URLSearchParams({
                      ...(selectedCategory !== "Semua" ? { kategori: selectedCategory } : {}),
                      page: String(currentPage + 1),
                    }).toString()}`}
                    className="flex h-10 items-center gap-1 rounded-xl border border-border bg-card px-3 text-xs sm:text-sm font-medium text-foreground hover:bg-secondary transition-colors"
                  >
                    Berikutnya
                    <ChevronRight className="h-4 w-4" />
                  </Link>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
