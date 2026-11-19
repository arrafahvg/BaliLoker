import type { Metadata } from "next";
import { Suspense } from "react";
import JobsView from "@/components/jobs/jobs-view";
import { JobGridSkeleton } from "@/components/jobs/job-card-skeleton";
import JsonLd from "@/components/seo/jsonld";
import {
  getPublicCategories,
  getPublicJobTypes,
  getPublicLocations,
  searchJobs,
  type JobSearchFilters,
} from "@/lib/repositories/public-jobs";
import { getPublicBanners } from "@/lib/repositories/public-content";
import { DEFAULT_KEYWORDS, SITE_NAME, siteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Loker Bali Terbaru — Info Lowongan Kerja di Bali",
  description: "Cari info loker Bali dan lowongan kerja Bali terbaru hari ini berdasarkan lokasi, kategori, dan gaji. Lamar gratis langsung via WhatsApp & email tanpa ribet.",
  keywords: DEFAULT_KEYWORDS,
  alternates: { canonical: "/jobs" },
  openGraph: {
    title: "Loker Bali Terbaru — Info Lowongan Kerja di Bali",
    description: "Cari info loker Bali dan lowongan kerja Bali terbaru hari ini berdasarkan lokasi, kategori, dan gaji.",
    type: "website",
    siteName: SITE_NAME,
    locale: "id_ID",
    url: siteUrl() + "/jobs",
  },
  twitter: {
    card: "summary_large_image",
    title: "Loker Bali Terbaru — Info Lowongan Kerja di Bali",
    description: "Cari info loker Bali dan lowongan kerja Bali terbaru hari ini berdasarkan lokasi, kategori, dan gaji.",
  },
};

export const dynamic = "force-dynamic";

/** How many jobs one page holds. The database returns exactly this many. */
const PAGE_SIZE = 24;

/** The filters and the page number, all read from the query string. */
type JobsSearchParams = {
  q?: string;
  location?: string;
  area?: string;
  category?: string;
  type?: string;
  work_mode?: string;
  experience?: string;
  education?: string;
  featured?: string;
  sort?: string;
  page?: string;
};

/**
 * Reads a repeatable filter from the query string.
 *
 * The filter panel allows several values per filter, so each one is a
 * comma-separated list in the URL: `?category=a,b`. An absent or empty
 * value means "no filter".
 */
function listParam(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

function intParam(value: string | undefined, fallback: number): number {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

const SORT_VALUES = ["recommended", "newest", "salary_high", "salary_low"] as const;
type SortValue = (typeof SORT_VALUES)[number];

function sortParam(value: string | undefined): SortValue {
  return SORT_VALUES.includes(value as SortValue) ? (value as SortValue) : "recommended";
}

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<JobsSearchParams>;
}) {
  const params = await searchParams;

  return (
    <Suspense
      fallback={
        <div className="container-page py-16">
          <JobGridSkeleton count={12} />
        </div>
      }
    >
      <JobsContent params={params} />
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
async function JobsContent({ params }: { params: JobsSearchParams }) {
  const keyword = (params.q ?? "").trim();
  const page = intParam(params.page, 1);

  const filters: JobSearchFilters = {
    keyword,
    locations: listParam(params.location),
    areas: listParam(params.area),
    categories: listParam(params.category),
    types: listParam(params.type),
    workModes: listParam(params.work_mode),
    experience: listParam(params.experience),
    education: listParam(params.education),
    featuredOnly: params.featured === "1",
    sort: sortParam(params.sort),
  };

  // One database call returns the page of jobs AND the total number of
  // matches, so the "N jobs" count and the pager need no extra round trip.
  const [result, locations, categories, jobTypes, banners] = await Promise.all([
    searchJobs(filters, { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE }),
    getPublicLocations(),
    getPublicCategories(),
    getPublicJobTypes(),
    getPublicBanners("jobs_sidebar"),
  ]);
  let { jobs, total } = result;

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // A page number past the end of the result set (a stale or shared link)
  // would show an empty grid. Show the last page that has results instead.
  // (A `redirect()` cannot be used here: this component renders inside a
  // Suspense boundary, so the response has already started streaming by the
  // time the total is known and the status code can no longer be changed.)
  let effectivePage = page;
  if (jobs.length === 0 && page > 1) {
    effectivePage = Math.min(page, totalPages);
    const retry = await searchJobs(filters, {
      limit: PAGE_SIZE,
      offset: (effectivePage - 1) * PAGE_SIZE,
    });
    jobs = retry.jobs;
    total = retry.total;
  }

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
        total={total}
        page={effectivePage}
        totalPages={totalPages}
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
