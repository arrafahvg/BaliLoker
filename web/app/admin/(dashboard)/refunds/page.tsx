import type { Metadata } from "next";
import AdminDashboardLayout from "../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import RefundsList from "./RefundsList";

export const metadata: Metadata = {
  title: "Refunds — BaliKerja Admin",
  robots: { index: false, follow: false },
};

interface RefundsPageProps {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}

const PAGE_SIZE = 20;
const VALID_STATUSES = ["REQUESTED", "PROCESSING", "COMPLETED", "FAILED"];

export default async function RefundsPage({ searchParams }: RefundsPageProps) {
  await requireAdmin("refunds");

  const { status, q, page } = await searchParams;
  const currentStatus =
    status && (VALID_STATUSES.includes(status) || status === "ALL") ? status : "ALL";
  const currentSearch = q ? q.trim() : "";
  const currentPage = Math.max(1, parseInt(page || "1", 10) || 1);
  const offset = (currentPage - 1) * PAGE_SIZE;

  // 1. Aggregate refund summary across the whole ledger (spec §78)
  const { data: allRefunds } = await supabaseAdmin
    .from("refunds")
    .select("status, amount_idr");

  let completedCount = 0;
  let completedVolume = 0;
  let processingCount = 0;
  let pendingVolume = 0;
  let failedCount = 0;
  let requestedCount = 0;
  let manualAttentionCount = 0;

  for (const r of allRefunds ?? []) {
    if (r.status === "COMPLETED") {
      completedCount++;
      completedVolume += r.amount_idr;
    } else if (r.status === "PROCESSING") {
      processingCount++;
      pendingVolume += r.amount_idr;
    } else if (r.status === "REQUESTED") {
      requestedCount++;
      pendingVolume += r.amount_idr;
      manualAttentionCount++;
    } else if (r.status === "FAILED") {
      failedCount++;
      manualAttentionCount++;
    }
  }

  // 2. Paginated refund ledger with joined payment/submission context
  let query = supabaseAdmin
    .from("refunds")
    .select(
      `id, external_id, provider, amount_idr, reason, status, raw_payload, created_at, updated_at,
       payments(
         id, external_id, status, payment_type, paid_at,
         job_submissions(
           id, contact_name, contact_email, contact_phone,
           jobs!job_submissions_job_id_fkey(id, title, slug, company_name, status)
         )
       )`,
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1);

  if (currentStatus !== "ALL") {
    query = query.eq("status", currentStatus);
  }

  if (currentSearch) {
    query = query.or(
      `external_id.ilike.%${currentSearch}%,payments.external_id.ilike.%${currentSearch}%`
    );
  }

  const { data: refundsData, count: totalCount, error } = await query;

  if (error) {
    console.error("REFUNDS_LOAD_FAILED:", error);
    throw new Error(`REFUNDS_LOAD_FAILED: ${error.message}`);
  }

  const refunds = (refundsData ?? []).map((r) => {
    const payment = Array.isArray(r.payments) ? r.payments[0] : r.payments;
    const sub = (Array.isArray(payment?.job_submissions) ? payment.job_submissions[0] : payment?.job_submissions) as {
      contact_name: string;
      contact_email: string;
      contact_phone: string;
      jobs: { id: string; title: string; slug: string; company_name: string; status: string }[];
    } | null;
    const job = Array.isArray(sub?.jobs) ? sub.jobs[0] : sub?.jobs;

    return {
      id: r.id,
      externalId: r.external_id,
      provider: r.provider,
      amountIdr: r.amount_idr,
      reason: r.reason,
      status: r.status,
      rawPayload: r.raw_payload as Record<string, unknown> | null,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      payment: payment
        ? {
            id: payment.id,
            externalId: payment.external_id,
            status: payment.status,
            paymentType: payment.payment_type,
            paidAt: payment.paid_at,
          }
        : null,
      contactName: sub?.contact_name ?? "",
      contactEmail: sub?.contact_email ?? "",
      contactPhone: sub?.contact_phone ?? "",
      job: job
        ? { id: job.id, title: job.title, slug: job.slug, company: job.company_name, status: job.status }
        : null,
    };
  });

  const total = totalCount ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE) || 1;

  return (
    <AdminDashboardLayout>
      <RefundsList
        refunds={refunds}
        totalCount={total}
        currentPage={currentPage}
        totalPages={totalPages}
        currentStatus={currentStatus}
        currentSearch={currentSearch}
        summary={{
          completedCount,
          completedVolume,
          processingCount,
          pendingVolume,
          failedCount,
          requestedCount,
          manualAttentionCount,
          totalRefunds: allRefunds?.length ?? 0,
        }}
      />
    </AdminDashboardLayout>
  );
}