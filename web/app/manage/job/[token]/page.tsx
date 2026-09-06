import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import ManageJobView from "@/components/manage/manage-job-view";

export const metadata: Metadata = {
  title: "Status Lowongan — BaliKerja",
  robots: { index: false },
};

export default async function ManageJobPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  const query = await searchParams;

  // Midtrans appends order_id to the finish callback. If the payment belongs to
  // a different job than the URL token (e.g. a stale Snap session), send the
  // employer to the correct management page instead of showing the wrong job.
  const orderId = typeof query.order_id === "string" ? query.order_id : "";
  if (orderId) {
    const { data: payment } = await supabaseAdmin
      .from("payments")
      .select("external_id, job_submissions!payments_submission_id_fkey(jobs(management_token))")
      .eq("external_id", orderId)
      .maybeSingle();
    if (payment) {
      const join = payment.job_submissions as unknown as
        | { jobs: { management_token: string } | { jobs: { management_token: string } }[] }
        | null;
      const node = Array.isArray(join) ? join[0] : join;
      const jobRaw = node?.jobs as { management_token: string } | { management_token: string }[] | undefined;
      const job = Array.isArray(jobRaw) ? jobRaw[0] : jobRaw;
      const correctToken = job?.management_token;
      if (correctToken && correctToken !== token) {
        redirect(`/manage/job/${correctToken}`);
      }
    }
  }

  const { data: job } = await supabaseAdmin
    .from("jobs").select("id").eq("management_token", token).maybeSingle();
  if (!job) notFound();
  return <ManageJobView token={token} />;
}
