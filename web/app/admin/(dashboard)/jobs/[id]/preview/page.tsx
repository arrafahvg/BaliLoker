import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { requireAdmin } from "@/lib/admin-auth";
import { getJobForAdminPreview } from "@/lib/repositories/admin-job-preview";
import JobDetailView from "@/components/jobs/job-detail-view";

export const metadata: Metadata = {
  title: "Job preview — BaliKerja Admin",
  // An admin-only preview of an unpublished job must never be indexed.
  robots: { index: false, follow: false },
};

/**
 * Admin preview of a job that is not published yet (`/admin/jobs/<id>/preview`).
 *
 * The moderator needs to judge the ad the way a seeker will see it, but the
 * public page only serves PUBLISHED/EXPIRED rows — so this route reads the row
 * with the service role and renders the REAL public `JobDetailView` with the
 * public site chrome. The only difference is `preview`, which disables
 * applying, reporting and sharing.
 *
 * The page lives under `/admin`, so the admin guard applies — but it renders
 * the public layout (see `components/providers.tsx`), which is the whole point
 * of the preview.
 */
export default async function AdminJobPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin("moderation");
  const { id } = await params;

  const job = await getJobForAdminPreview(id);
  if (!job) notFound();

  return (
    <>
      {/* Preview banner — this page is NOT the live listing. */}
      <div className="sticky top-0 z-30 border-b border-amber-300 bg-amber-50 px-4 py-2.5 dark:border-amber-800 dark:bg-amber-950">
        <div className="container-page flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
            <ShieldAlert className="h-3.5 w-3.5" /> Preview
          </span>
          <p className="text-sm text-amber-900 dark:text-amber-200">
            This is how the listing will look to job seekers. It is not published yet — applying, reporting and
            sharing are disabled.
          </p>
          <Link
            href="/admin"
            className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-amber-900 underline hover:text-amber-700 dark:text-amber-200"
          >
            <ArrowLeft className="h-4 w-4" /> Back to moderation queue
          </Link>
        </div>
      </div>

      <JobDetailView job={job} relatedJobs={[]} preview />
    </>
  );
}
