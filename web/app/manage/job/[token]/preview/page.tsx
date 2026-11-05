import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { getJobForAdminPreview } from "@/lib/repositories/admin-job-preview";
import JobDetailView from "@/components/jobs/job-detail-view";

export const metadata: Metadata = {
  title: "Job preview — BaliKerja",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ManageJobPreviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { data: job } = await supabaseAdmin
    .from("jobs")
    .select("id, status")
    .eq("management_token", token)
    .maybeSingle();
  if (!job) notFound();
  const preview = await getJobForAdminPreview(job.id);
  if (!preview) notFound();
  return (
    <>
      <div className="sticky top-0 z-30 border-b border-amber-300 bg-amber-50 px-4 py-2.5 dark:border-amber-800 dark:bg-amber-950">
        <div className="container-page flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
            <ShieldAlert className="h-3.5 w-3.5" /> Preview
          </span>
          <p className="text-sm text-amber-900 dark:text-amber-200">
            This is how the listing will look to job seekers. It is not published yet.
          </p>
          <div className="ml-auto flex items-center gap-3">
            <Link
              href={`/manage/job/${token}`}
              className="inline-flex items-center gap-1 text-sm font-medium text-amber-900 underline hover:text-amber-700 dark:text-amber-200"
            >
              <ArrowLeft className="h-4 w-4" /> Back to job management
            </Link>
            {(job.status === "PENDING_PAYMENT" || job.status === "CHANGES_REQUESTED") && (
              <Link
                href={`/manage/job/${token}/edit`}
                className="inline-flex items-center gap-1 text-sm font-medium text-amber-900 underline hover:text-amber-700 dark:text-amber-200"
              >
                Edit job
              </Link>
            )}
          </div>
        </div>
      </div>
      <div className="container-page pt-5">
        <Link
          href={`/manage/job/${token}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" /> Back to job management
        </Link>
      </div>
      <JobDetailView job={preview} relatedJobs={[]} preview />
    </>
  );
}