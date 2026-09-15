import type { Metadata } from "next";
import { Suspense } from "react";
import JobsView from "@/components/jobs/jobs-view";
import { JobGridSkeleton } from "@/components/jobs/job-card-skeleton";
import JsonLd from "@/components/seo/jsonld";
import { getPublicCategories, getPublicJobTypes, getPublicLocations, getPublishedJobs, searchPublishedJobs } from "@/lib/repositories/public-jobs";
import { getPublicBanners } from "@/lib/repositories/public-content";
import { SITE_NAME, siteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Lowongan Kerja di Bali",
  description: "Cari dan filter lowongan kerja terbaru di Bali berdasarkan lokasi, kategori, dan tipe pekerjaan. Gratis untuk pencari kerja, tanpa registrasi.",
  alternates: { canonical: "/jobs" },
  openGraph: { title: "Lowongan Kerja di Bali", description: "Cari dan filter lowongan kerja terbaru di Bali berdasarkan lokasi, kategori, dan tipe pekerjaan.", type: "website", siteName: SITE_NAME, locale: "id_ID", url: siteUrl() + "/jobs" },
  twitter: { card: "summary_large_image", title: "Lowongan Kerja di Bali", description: "Cari dan filter lowongan kerja terbaru di Bali berdasarkan lokasi, kategori, dan tipe pekerjaan." },
};

export const dynamic = "force-dynamic";

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const keyword = (q ?? "").trim();

  return (
    <Suspense
      fallback={
        <div className="container-page py-16">
          <JobGridSkeleton count={12} />
        </div>
      }
    >
      <JobsContent keyword={keyword} />
    </Suspense>
  );
}

/**
 * Filters + listings are fetched in this child so `/jobs` renders immediately and
 * streams the grid skeleton. Fetching at page level would suspend the page; the
 * global `app/loading.tsx` boundary that used to absorb that was removed on
 * purpose, because a pre-streamed shell locks the HTTP status and silently turns
 * every `notFound()` / `permanentRedirect()` in the app into an HTTP 200.
 */
async function JobsContent({ keyword }: { keyword: string }) {
  const [jobs, locations, categories, jobTypes, banners] = await Promise.all([
    keyword ? searchPublishedJobs(keyword) : getPublishedJobs(),
    getPublicLocations(),
    getPublicCategories(),
    getPublicJobTypes(),
    getPublicBanners("jobs_sidebar"),
  ]);

  const base = siteUrl();
  // ItemList of the freshest vacancies so search engines and AI crawlers can
  // enumerate actual openings directly from /jobs.
  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Lowongan Kerja di Bali",
    url: `${base}/jobs`,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: jobs.slice(0, 20).map((j, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${base}/jobs/${j.slug}`,
        name: j.title,
      })),
    },
  };

  return (
    <>
      <JobsView
        jobs={jobs}
        locations={locations}
        categories={categories}
        jobTypes={jobTypes}
        sidebarBanners={banners}
        initialQuery={keyword}
        serverSearched={Boolean(keyword)}
      />
      <JsonLd data={collectionJsonLd} />
    </>
  );
}

