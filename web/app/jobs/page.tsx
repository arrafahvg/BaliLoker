import type { Metadata } from "next";
import { Suspense } from "react";
import JobsView from "@/components/jobs/jobs-view";
import { getPublicCategories, getPublicJobTypes, getPublicLocations, getPublishedJobs, searchPublishedJobs } from "@/lib/repositories/public-jobs";
import { getPublicBanners } from "@/lib/repositories/public-content";

export const metadata: Metadata = {
  title: "Lowongan Kerja di Bali",
  description: "Cari dan filter lowongan kerja terbaru di Bali berdasarkan lokasi, kategori, dan tipe pekerjaan.",
  alternates: { canonical: "/jobs" },
};

export const dynamic = "force-dynamic";

export default async function JobsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const keyword = (q ?? "").trim();
  const [jobs, locations, categories, jobTypes, banners] = await Promise.all([
    keyword ? searchPublishedJobs(keyword) : getPublishedJobs(),
    getPublicLocations(),
    getPublicCategories(),
    getPublicJobTypes(),
    getPublicBanners("jobs_sidebar"),
  ]);
  return (
    <Suspense fallback={<div className="container-page py-16 text-center text-muted-foreground">Loading…</div>}>
      <JobsView
        jobs={jobs}
        locations={locations}
        categories={categories}
        jobTypes={jobTypes}
        sidebarBanners={banners}
        initialQuery={keyword}
        serverSearched={Boolean(keyword)}
      />
    </Suspense>
  );
}
