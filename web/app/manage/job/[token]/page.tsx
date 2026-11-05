import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import type { Lang } from "@/types";
import { supabaseAdmin } from "@/lib/supabase/admin";
import ManageJobView from "@/components/manage/manage-job-view";

export const metadata: Metadata = {
  title: "Status Lowongan — BaliKerja",
  robots: { index: false },
};

// Always resolve fresh: the Midtrans finish redirect lands here with live
// payment state, so static caching must never serve a stale job.
export const dynamic = "force-dynamic";
export const revalidate = 0;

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
    // Two-step lookup (no embedded join) — far more robust than relying on
    // PostgREST FK hint names. If the order belongs to a different job than
    // the URL token (stale Snap session / old tab), always send the employer
    // to the management page of the job the payment actually belongs to.
    const { data: payment } = await supabaseAdmin
      .from("payments")
      .select("submission_id")
      .eq("external_id", orderId)
      .maybeSingle();

    let ownedToken: string | null = null;
    if (payment?.submission_id) {
      const { data: sub } = await supabaseAdmin
        .from("job_submissions")
        .select("job_id")
        .eq("id", payment.submission_id)
        .maybeSingle();
      if (sub?.job_id) {
        const { data: owned } = await supabaseAdmin
          .from("jobs")
          .select("management_token")
          .eq("id", sub.job_id)
          .maybeSingle();
        ownedToken = owned?.management_token ?? null;
      }
    }
    if (ownedToken && ownedToken !== token) {
      redirect(`/manage/job/${ownedToken}`);
    }
  }

  const { data: job } = await supabaseAdmin
    .from("jobs").select("id").eq("management_token", token).maybeSingle();
  if (!job) notFound();
  const lang = ((await cookies()).get("balikerja_lang")?.value === "en" ? "en" : "id") as Lang;
  const resubmitted = query.resubmitted === "true" || query.updated === "true";
  return <ManageJobView token={token} lang={lang} resubmitted={resubmitted} />;
}
