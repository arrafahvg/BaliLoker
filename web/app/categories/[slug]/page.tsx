import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getPublicCategories, getPublishedJobs } from "@/lib/repositories/public-jobs";
import { categoryLabel } from "@/lib/category-label";
import CategoryView from "@/components/categories/category-view";
import JsonLd from "@/components/seo/jsonld";
import { SITE_NAME, absoluteUrl, siteUrl } from "@/lib/seo";
import type { Lang } from "@/types";

interface PageProps {
  params: Promise<{ slug: string }>;
}

/** The site is cookie-driven per language (same pattern as /events and /cv). */
async function getLang(): Promise<Lang> {
  return (await cookies()).get("balikerja_lang")?.value === "en" ? "en" : "id";
}

/**
 * Counts published jobs in a category, honouring the multi-category model
 * (migration 026): a job counts once per category it lists, and categorySlug
 * is the legacy single-category fallback for rows written before that column.
 */
function countInCategory(jobs: Awaited<ReturnType<typeof getPublishedJobs>>, slug: string): number {
  return jobs.filter((j) => (j.categorySlugs ?? [j.categorySlug]).includes(slug)).length;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const lang = await getLang();
  const category = (await getPublicCategories()).find((item) => item.slug === slug);
  // 404 from generateMetadata so the HTTP status is real (the app shell in
  // app/loading.tsx has already been streamed by the time the page body runs).
  if (!category) notFound();

  const label = categoryLabel(category, lang);
  const title =
    lang === "en"
      ? `Latest ${label} Jobs in Bali — Apply Free | BaliKerja`
      : `Lowongan Kerja ${label} Terbaru di Bali — Lamar Gratis | BaliKerja`;
  const description =
    lang === "en"
      ? `Find the latest ${label} jobs in Bali. Every listing is reviewed by our team, and you can apply directly over WhatsApp or email. Free for job seekers, no sign-up.`
      : `Temukan lowongan kerja ${label} terbaru di Bali. Semua lowongan ditinjau admin, lamar langsung via WhatsApp atau email. Gratis untuk pencari kerja, tanpa registrasi.`;

  return {
    title,
    description,
    alternates: { canonical: "/categories/" + slug },
    openGraph: {
      title,
      description,
      type: "website",
      siteName: SITE_NAME,
      locale: lang === "en" ? "en_US" : "id_ID",
      url: absoluteUrl(`/categories/${slug}`),
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function CategoryPage({ params }: PageProps) {
  const { slug } = await params;
  const lang = await getLang();
  const [categories, jobs] = await Promise.all([getPublicCategories(), getPublishedJobs()]);
  const category = categories.find((item) => item.slug === slug);
  if (!category) notFound();

  const label = categoryLabel(category, lang);
  const activeCount = countInCategory(jobs, slug);

  // An active category with no published job yet renders an "Ada 0 lowongan"
  // page: thin content that is indexable and listed in the sitemap. Twelve new
  // categories arrive empty in migration 029, so 404 them until they hold a real
  // listing. The page reappears by itself as soon as a job is published.
  // (Owner-approved: hide + deindex empty category pages.)
  if (activeCount === 0) notFound();

  const seo = {
    title: lang === "en" ? `${label} jobs in Bali` : `Lowongan Kerja ${label} di Bali`,
    paragraphs:
      lang === "en"
        ? [
            `There are ${activeCount} active ${label} jobs in Bali right now. Every listing is reviewed by our team before it goes live, and you can apply directly over WhatsApp or email — 100% free, no sign-up.`,
            `${label} roles are available across areas such as Badung (Canggu, Seminyak, Kuta), Denpasar, Gianyar (Ubud) and the rest of Bali. Use the filters to narrow by location, job type, salary range and experience level.`,
            "Application tips: prepare a short, professional message and mention the most relevant experience before you get in touch with the employer.",
          ]
        : [
            `Ada ${activeCount} lowongan kerja ${label} aktif di Bali saat ini. Semua lowongan ditinjau admin sebelum tayang, dan Anda bisa melamar langsung melalui WhatsApp atau email — 100% gratis, tanpa registrasi.`,
            `Lowongan ${label} tersedia di berbagai area seperti Badung (Canggu, Seminyak, Kuta), Denpasar, Gianyar (Ubud), dan daerah lainnya. Gunakan filter untuk mempersempit berdasarkan lokasi, tipe pekerjaan, rentang gaji, dan tingkat pengalaman.`,
            "Tips melamar: siapkan pesan lamaran singkat yang profesional dan sebutkan pengalaman relevan Anda sebelum menghubungi pemberi kerja.",
          ],
    linksTitle: lang === "en" ? "Jobs by location" : "Lowongan per lokasi",
    links: [
      { href: "/locations/badung", label: lang === "en" ? "Jobs in Badung" : "Lowongan di Badung" },
      { href: "/locations/denpasar", label: lang === "en" ? "Jobs in Denpasar" : "Lowongan di Denpasar" },
      { href: "/locations/gianyar", label: lang === "en" ? "Jobs in Gianyar" : "Lowongan di Gianyar" },
      { href: "/locations/buleleng", label: lang === "en" ? "Jobs in Buleleng" : "Lowongan di Buleleng" },
    ],
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: lang === "en" ? "Home" : "Beranda", item: `${siteUrl()}/` },
      { "@type": "ListItem", position: 2, name: lang === "en" ? "Job Categories" : "Kategori Lowongan", item: `${siteUrl()}/categories` },
      { "@type": "ListItem", position: 3, name: label, item: absoluteUrl(`/categories/${category.slug}`) },
    ],
  };

  return (
    <>
      <JsonLd data={breadcrumbJsonLd} />
      <CategoryView category={category} jobs={jobs} seo={seo} />
    </>
  );
}
