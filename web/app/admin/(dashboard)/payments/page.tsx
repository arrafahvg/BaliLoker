import type { Metadata } from "next";
import AdminDashboardLayout from "../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import PaymentsList from "./PaymentsList";

export const metadata: Metadata = {
  title: "Payments & Reconciliation — BaliKerja Admin",
  robots: { index: false, follow: false },
};

interface PaymentsPageProps {
  searchParams: Promise<{
    status?: string;
    type?: string;
    q?: string;
    page?: string;
  }>;
}

const PAGE_SIZE = 20;
const VALID_STATUSES = ["PAID", "PENDING", "FAILED", "EXPIRED", "CANCELLED", "REFUND_REQUESTED", "REFUNDED"];

/** Helper to estimate gateway transaction fee (§4, §36) */
function estimateFee(amountIdr: number, paymentType?: string | null): number {
  if (!paymentType) return Math.round(amountIdr * 0.015);
  const pt = paymentType.toLowerCase();
  if (pt.includes("qris")) return Math.round(amountIdr * 0.007);
  if (pt.includes("gopay") || pt.includes("shopee")) return Math.round(amountIdr * 0.02);
  if (pt.includes("bank") || pt.includes("va") || pt.includes("echannel") || pt.includes("transfer")) return 4000;
  if (pt.includes("card")) return Math.round(amountIdr * 0.029 + 2000);
  return Math.round(amountIdr * 0.015);
}

export default async function PaymentsPage({ searchParams }: PaymentsPageProps) {
  await requireAdmin("payments");

  const { status, type, q, page } = await searchParams;
  const currentStatus = status && (VALID_STATUSES.includes(status) || status === "ALL") ? status : "ALL";
  const currentType = type ? type.trim() : "ALL";
  const currentSearch = q ? q.trim() : "";
  const currentPage = Math.max(1, parseInt(page || "1", 10) || 1);
  const offset = (currentPage - 1) * PAGE_SIZE;

  // 1. Compute aggregate economics and counts across all payments (§4, §36)
  const { data: allPaymentsSummary } = await supabaseAdmin
    .from("payments")
    .select("status, amount_idr, payment_type");

  let grossRevenue = 0;
  let estimatedGatewayFees = 0;
  let pendingVolume = 0;
  let pendingCount = 0;
  let paidCount = 0;
  let failedCount = 0;
  let refundedCount = 0;
  let refundedVolume = 0;

  for (const p of allPaymentsSummary ?? []) {
    if (p.status === "PAID") {
      grossRevenue += p.amount_idr;
      paidCount++;
      estimatedGatewayFees += estimateFee(p.amount_idr, p.payment_type);
    } else if (p.status === "PENDING") {
      pendingVolume += p.amount_idr;
      pendingCount++;
    } else if (p.status === "FAILED" || p.status === "EXPIRED" || p.status === "CANCELLED") {
      failedCount++;
    } else if (p.status === "REFUNDED" || p.status === "REFUND_REQUESTED") {
      refundedCount++;
      refundedVolume += p.amount_idr;
    }
  }

  // Also query refunds table for exact settled refund amount
  const { data: refundsSummary } = await supabaseAdmin
    .from("refunds")
    .select("amount_idr, status");

  let confirmedRefundsTotal = 0;
  for (const r of refundsSummary ?? []) {
    if (r.status === "COMPLETED") {
      confirmedRefundsTotal += r.amount_idr;
    }
  }

  const netRevenue = Math.max(0, grossRevenue - estimatedGatewayFees - confirmedRefundsTotal);

  // 2. Fetch paginated payments matching filters
  let query = supabaseAdmin
    .from("payments")
    .select(
      `id, external_id, provider, amount_idr, status, payment_type, raw_payload, paid_at, created_at, updated_at,
       job_submissions(
         id, contact_name, contact_email, contact_phone, package_id,
         jobs!job_submissions_job_id_fkey(id, title, slug, company_name, status)
       )`,
      { count: "exact" }
    )
    .order("created_at", { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1);

  if (currentStatus !== "ALL") {
    query = query.eq("status", currentStatus);
  }

  if (currentType !== "ALL") {
    query = query.ilike("payment_type", `%${currentType}%`);
  }

  if (currentSearch) {
    query = query.or(`external_id.ilike.%${currentSearch}%,job_submissions.contact_email.ilike.%${currentSearch}%,job_submissions.contact_name.ilike.%${currentSearch}%`);
  }

  const { data: paymentsData, count: totalCount, error } = await query;

  if (error) {
    console.error("PAYMENTS_LOAD_FAILED:", error);
    throw new Error(`PAYMENTS_LOAD_FAILED: ${error.message}`);
  }

  // 3. Resolve package codes/names from a flat lookup (avoids the PostgREST
  //    "job_packages_2" duplicate-alias bug that nested job_packages embeds hit
  //    because job_packages is reachable via both job_submissions and jobs).
  const packageIds = Array.from(
    new Set(
      (paymentsData ?? [])
        .map((p) => {
          const sub = Array.isArray(p.job_submissions) ? p.job_submissions[0] : p.job_submissions;
          return sub?.package_id as string | null;
        })
        .filter(Boolean) as string[]
    )
  );
  const { data: pkgRows } = packageIds.length
    ? await supabaseAdmin.from("job_packages").select("id, code, name").in("id", packageIds)
    : { data: [] as { id: string; code: string; name: string }[] };
  const packageById = new Map((pkgRows ?? []).map((pkg) => [pkg.id, pkg]));

  type JoinedSubmission = {
    id: string;
    contact_name: string;
    contact_email: string;
    contact_phone: string;
    package_id: string | null;
    jobs: { id: string; title: string; slug: string; company_name: string; status: string }[];
  };

  const formattedPayments = (paymentsData ?? []).map((p) => {
    const sub = (Array.isArray(p.job_submissions)
      ? p.job_submissions[0]
      : p.job_submissions) as JoinedSubmission | null;
    const job = sub?.jobs?.[0] ?? null;
    const pkg = sub?.package_id ? packageById.get(sub.package_id) : null;

    return {
      id: p.id,
      externalId: p.external_id,
      provider: p.provider,
      amountIdr: p.amount_idr,
      status: p.status,
      paymentType: p.payment_type || "Unknown",
      paidAt: p.paid_at,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
      rawPayload: p.raw_payload as Record<string, unknown> | null,
      estimatedFee: estimateFee(p.amount_idr, p.payment_type),
      contactName: sub?.contact_name ?? "—",
      contactEmail: sub?.contact_email ?? "—",
      contactPhone: sub?.contact_phone ?? "—",
      job: job
        ? {
            id: job.id,
            title: job.title,
            slug: job.slug,
            company: job.company_name,
            status: job.status,
          }
        : null,
      packageCode: pkg?.code ?? "BASIC",
      packageName: pkg?.name ?? "Standard",
    };
  });

  const total = totalCount ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE) || 1;

  return (
    <AdminDashboardLayout>
      <PaymentsList
        payments={formattedPayments}
        totalCount={total}
        currentPage={currentPage}
        totalPages={totalPages}
        currentStatus={currentStatus}
        currentType={currentType}
        currentSearch={currentSearch}
        economics={{
          grossRevenue,
          estimatedGatewayFees,
          refundedTotal: confirmedRefundsTotal || refundedVolume,
          netRevenue,
          pendingVolume,
          pendingCount,
          paidCount,
          failedCount,
          refundedCount,
          totalTransactions: allPaymentsSummary?.length ?? 0,
        }}
      />
    </AdminDashboardLayout>
  );
}