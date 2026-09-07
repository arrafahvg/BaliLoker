"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  CreditCard,
  RefreshCw,
  Copy,
  Check,
  Eye,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Building2,
  Briefcase,
  User,
  Mail,
  Phone,
  Receipt,
  Scale,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import PageHeader from "@/components/layout/page-header";
import { reconcilePaymentAction, bulkReconcilePaymentsAction, type PaymentManagementResult } from "../actions";

interface PaymentItem {
  id: string;
  externalId: string;
  provider: string;
  amountIdr: number;
  status: string;
  paymentType: string;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  rawPayload: Record<string, unknown> | null;
  estimatedFee: number;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  job: {
    id: string;
    title: string;
    slug: string;
    company: string;
    status: string;
  } | null;
  packageCode: string;
  packageName: string;
}

interface EconomicsSummary {
  grossRevenue: number;
  estimatedGatewayFees: number;
  refundedTotal: number;
  netRevenue: number;
  pendingVolume: number;
  pendingCount: number;
  paidCount: number;
  failedCount: number;
  refundedCount: number;
  totalTransactions: number;
}

interface PaymentsListProps {
  payments: PaymentItem[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  currentStatus: string;
  currentType: string;
  currentSearch: string;
  economics: EconomicsSummary;
}

const STATUS_COLORS: Record<string, string> = {
  PAID: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800",
  PENDING: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800",
  FAILED: "bg-red-100 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-300 dark:border-red-800",
  EXPIRED: "bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-900 dark:text-gray-300 dark:border-gray-800",
  CANCELLED: "bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-900 dark:text-gray-300 dark:border-gray-800",
  REFUND_REQUESTED: "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-800",
  REFUNDED: "bg-indigo-100 text-indigo-800 border-indigo-200 dark:bg-indigo-950 dark:text-indigo-300 dark:border-indigo-800",
};

function formatIdr(amount: number): string {
  return "Rp" + amount.toLocaleString("id-ID");
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PaymentsList({
  payments,
  totalCount,
  currentPage,
  totalPages,
  currentStatus,
  currentType,
  currentSearch,
  economics,
}: PaymentsListProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [searchInput, setSearchInput] = useState(currentSearch);
  const [selectedPayment, setSelectedPayment] = useState<PaymentItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [reconcilingId, setReconcilingId] = useState<string | null>(null);
  const [bulkRunning, setBulkRunning] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const updateFilters = (newParams: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(newParams).forEach(([key, val]) => {
      if (val === null || val === "" || val === "ALL") {
        params.delete(key);
      } else {
        params.set(key, val);
      }
    });
    params.set("page", "1");
    startTransition(() => {
      router.push(`/admin/payments?${params.toString()}`);
    });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateFilters({ q: searchInput });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(text);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleReconcile = async (paymentId: string) => {
    setReconcilingId(paymentId);
    setActionNotice(null);

    const formData = new FormData();
    formData.append("paymentId", paymentId);

    try {
      const result: PaymentManagementResult = await reconcilePaymentAction({}, formData);
      if (result.error) {
        setActionNotice({ type: "error", message: result.error });
      } else if (result.success) {
        setActionNotice({ type: "success", message: result.success });
      }
    } catch (err) {
      setActionNotice({
        type: "error",
        message: err instanceof Error ? err.message : "Reconciliation failed.",
      });
    } finally {
      setReconcilingId(null);
      startTransition(() => router.refresh());
    }
  };

  const handleBulkReconcile = async () => {
    setBulkRunning(true);
    setActionNotice(null);
    try {
      const result = await bulkReconcilePaymentsAction(payments.map((p) => p.id));
      setActionNotice({
        type: result.failed > 0 ? "error" : "success",
        message:
          `Bulk reconcile: ${result.succeeded}/${result.total} succeeded` +
          (result.failed > 0 ? `, ${result.failed} failed. ${result.details.slice(0, 3).join(" | ")}` : "."),
      });
    } catch (err) {
      setActionNotice({ type: "error", message: err instanceof Error ? err.message : "Bulk reconcile failed." });
    } finally {
      setBulkRunning(false);
      startTransition(() => router.refresh());
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payment Ledger & Reconciliation"
        subtitle="Monitor transactions, gateway fee economics, and synchronize internal state with Midtrans (spec §4, §6, §77)."
      />

      {/* Bulk actions */}
      <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3">
        <p className="text-xs text-muted-foreground">
          Bulk action runs for all {payments.length} payments on this page.
        </p>
        <Button
          size="sm"
          variant="outline"
          disabled={bulkRunning || isPending || payments.length === 0}
          onClick={handleBulkReconcile}
          className="flex items-center gap-1.5 text-xs"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${bulkRunning ? "animate-spin" : ""}`} />
          {bulkRunning ? "Reconciling…" : "Reconcile all on this page"}
        </Button>
      </div>

      {/* Action Notification */}
      {actionNotice && (
        <div
          role="alert"
          className={`p-4 rounded-xl border flex items-center justify-between text-sm ${
            actionNotice.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200"
              : "bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {actionNotice.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
            )}
            <span>{actionNotice.message}</span>
          </div>
          <button
            onClick={() => setActionNotice(null)}
            className="text-xs font-semibold underline hover:opacity-75"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Economics Summary KPI Cards (Spec §4, §36) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-emerald-500 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground text-xs font-medium uppercase tracking-wider">
              <span>Gross Revenue</span>
              <DollarSign className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 text-2xl font-bold font-heading text-foreground">
              {formatIdr(economics.grossRevenue)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {economics.paidCount} settled transactions
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-amber-500 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground text-xs font-medium uppercase tracking-wider">
              <span>Est. Gateway Fees</span>
              <Receipt className="h-4 w-4 text-amber-600" />
            </div>
            <div className="mt-2 text-2xl font-bold font-heading text-amber-700 dark:text-amber-400">
              {formatIdr(economics.estimatedGatewayFees)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              QRIS 0.7% / E-wallet 2% / VA Rp4k rule (§4)
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-indigo-500 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground text-xs font-medium uppercase tracking-wider">
              <span>Confirmed Refunds</span>
              <Scale className="h-4 w-4 text-indigo-600" />
            </div>
            <div className="mt-2 text-2xl font-bold font-heading text-indigo-700 dark:text-indigo-400">
              {formatIdr(economics.refundedTotal)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {economics.refundedCount} refunds processed (§9)
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-primary shadow-sm bg-primary/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-primary text-xs font-semibold uppercase tracking-wider">
              <span>Net Revenue</span>
              <CheckCircle2 className="h-4 w-4 text-primary" />
            </div>
            <div className="mt-2 text-2xl font-extrabold font-heading text-foreground">
              {formatIdr(economics.netRevenue)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Gross − Gateway Fees − Refunds
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="bg-card border border-border rounded-xl p-4 space-y-4 shadow-sm">
        {/* Status Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 text-sm border-b border-border">
          {[
            { id: "ALL", label: "All Transactions", count: economics.totalTransactions },
            { id: "PAID", label: "Settled (PAID)", count: economics.paidCount },
            { id: "PENDING", label: "Pending", count: economics.pendingCount },
            { id: "REFUNDED", label: "Refunded", count: economics.refundedCount },
            { id: "FAILED", label: "Failed / Expired", count: economics.failedCount },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => updateFilters({ status: tab.id })}
              className={`px-3.5 py-2 rounded-lg font-medium whitespace-nowrap transition-colors flex items-center gap-2 ${
                currentStatus === tab.id
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-xs px-1.5 py-0.5 rounded-full ${
                  currentStatus === tab.id
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-secondary text-secondary-foreground"
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {/* Search & Method Controls */}
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search Order ID, email, or company..."
              className="pl-9 text-sm"
            />
          </form>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <select
              value={currentType}
              onChange={(e) => updateFilters({ type: e.target.value })}
              className="text-xs border border-border rounded-lg px-3 py-2 bg-background text-foreground"
              aria-label="Filter by Payment Method"
            >
              <option value="ALL">All Payment Types</option>
              <option value="qris">QRIS</option>
              <option value="gopay">GoPay</option>
              <option value="bank_transfer">Virtual Account / Bank Transfer</option>
              <option value="credit_card">Credit Card</option>
            </select>

            {(currentSearch || currentStatus !== "ALL" || currentType !== "ALL") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchInput("");
                  updateFilters({ q: null, status: null, type: null });
                }}
                className="text-xs text-muted-foreground"
              >
                Reset Filters
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Payments Table */}
      <div className="border border-border rounded-xl bg-card overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm" role="table">
            <thead className="bg-secondary/50 text-xs font-semibold text-muted-foreground uppercase border-b border-border">
              <tr>
                <th className="py-3.5 px-4">Order ID & Date</th>
                <th className="py-3.5 px-4">Job & Company</th>
                <th className="py-3.5 px-4">Payer Contact</th>
                <th className="py-3.5 px-4">Amount & Package</th>
                <th className="py-3.5 px-4">Method & Est. Fee</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-muted-foreground">
                    <Receipt className="h-8 w-8 mx-auto mb-2 opacity-40" />
                    <p className="font-medium text-foreground">No payments found</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Try adjusting search filters or check again later.
                    </p>
                  </td>
                </tr>
              ) : (
                payments.map((p) => {
                  const isReconciling = reconcilingId === p.id;

                  return (
                    <tr key={p.id} className="hover:bg-secondary/30 transition-colors">
                      {/* Order ID & Date */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-foreground">
                          <span>{p.externalId}</span>
                          <button
                            onClick={() => copyToClipboard(p.externalId)}
                            className="p-1 text-muted-foreground hover:text-foreground rounded transition-colors"
                            title="Copy Order ID"
                          >
                            {copiedId === p.externalId ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {p.paidAt ? formatDate(p.paidAt) : formatDate(p.createdAt)}
                        </div>
                      </td>

                      {/* Job & Company */}
                      <td className="py-3 px-4 max-w-xs">
                        {p.job ? (
                          <>
                            <div className="font-medium text-foreground truncate hover:text-primary transition-colors">
                              <Link href={`/admin/jobs?search=${encodeURIComponent(p.job.title)}`}>
                                {p.job.title}
                              </Link>
                            </div>
                            <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5 truncate">
                              <Building2 className="h-3 w-3 shrink-0" />
                              <span>{p.job.company}</span>
                            </div>
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground italic">Job submission unlinked</span>
                        )}
                      </td>

                      {/* Payer Contact */}
                      <td className="py-3 px-4">
                        <div className="font-medium text-foreground text-xs flex items-center gap-1">
                          <User className="h-3 w-3 text-muted-foreground" />
                          <span>{p.contactName}</span>
                        </div>
                        <div className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5 truncate">
                          <Mail className="h-3 w-3 text-muted-foreground" />
                          <span>{p.contactEmail}</span>
                        </div>
                      </td>

                      {/* Amount & Package */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-foreground text-sm">
                          {formatIdr(p.amountIdr)}
                        </div>
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0 mt-0.5 font-medium">
                          {p.packageCode}
                        </Badge>
                      </td>

                      {/* Method & Fee */}
                      <td className="py-3 px-4">
                        <Badge variant="secondary" className="capitalize text-xs font-normal">
                          {p.paymentType}
                        </Badge>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          Fee: ~{formatIdr(p.estimatedFee)}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${
                            STATUS_COLORS[p.status] || "bg-gray-100 text-gray-800 border-gray-200"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Reconcile Action (§77) */}
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isReconciling}
                            onClick={() => handleReconcile(p.id)}
                            title="Query Midtrans API and reconcile internal status"
                            className="h-8 px-2.5 text-xs text-foreground flex items-center gap-1.5"
                          >
                            <RefreshCw className={`h-3.5 w-3.5 ${isReconciling ? "animate-spin text-primary" : ""}`} />
                            <span className="hidden sm:inline">Reconcile</span>
                          </Button>

                          {/* View details */}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedPayment(p)}
                            title="View Raw Details"
                            className="h-8 w-8 p-0"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-card">
            <div className="text-xs text-muted-foreground">
              Showing <span className="font-semibold">{payments.length}</span> of{" "}
              <span className="font-semibold">{totalCount}</span> transactions
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage <= 1 || isPending}
                onClick={() => updateFilters({ page: String(currentPage - 1) })}
                className="h-8 w-8 p-0"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-xs px-2 text-muted-foreground font-medium">
                Page {currentPage} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages || isPending}
                onClick={() => updateFilters({ page: String(currentPage + 1) })}
                className="h-8 w-8 p-0"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Transaction Details Modal */}
      {selectedPayment && (
        <Dialog open={Boolean(selectedPayment)} onOpenChange={(open) => !open && setSelectedPayment(null)}>
          <div className="p-6 space-y-5 max-w-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-border pb-4">
              <div>
                <h3 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-primary" />
                  <span>Transaction #{selectedPayment.externalId}</span>
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Provider: <span className="uppercase font-semibold">{selectedPayment.provider}</span> • Created:{" "}
                  {formatDate(selectedPayment.createdAt)}
                </p>
              </div>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                  STATUS_COLORS[selectedPayment.status] || ""
                }`}
              >
                {selectedPayment.status}
              </span>
            </div>

            {/* Overview cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-secondary/40 rounded-lg border border-border">
                <span className="text-muted-foreground block">Gross Amount</span>
                <span className="font-bold text-base text-foreground font-heading">
                  {formatIdr(selectedPayment.amountIdr)}
                </span>
              </div>
              <div className="p-3 bg-secondary/40 rounded-lg border border-border">
                <span className="text-muted-foreground block">Payment Method</span>
                <span className="font-bold text-sm text-foreground capitalize">
                  {selectedPayment.paymentType}
                </span>
              </div>
              <div className="p-3 bg-secondary/40 rounded-lg border border-border">
                <span className="text-muted-foreground block">Settled At</span>
                <span className="font-bold text-xs text-foreground">
                  {selectedPayment.paidAt ? formatDate(selectedPayment.paidAt) : "Not Settled"}
                </span>
              </div>
            </div>

            {/* Payer info */}
            <div className="text-xs space-y-1.5 p-3 rounded-lg border border-border bg-card">
              <span className="font-semibold text-foreground block">Customer / Payer Contact</span>
              <div className="text-muted-foreground flex items-center gap-2">
                <span>Name: {selectedPayment.contactName}</span>
                <span>•</span>
                <span>Email: {selectedPayment.contactEmail}</span>
                <span>•</span>
                <span>Phone: {selectedPayment.contactPhone}</span>
              </div>
            </div>

            {/* Raw Gateway Payload */}
            <div>
              <span className="text-xs font-semibold text-foreground block mb-1.5">
                Provider Raw Payload (JSON)
              </span>
              <pre className="p-3 bg-secondary/60 rounded-lg text-[11px] font-mono overflow-x-auto border border-border text-foreground max-h-48">
                {selectedPayment.rawPayload
                  ? JSON.stringify(selectedPayment.rawPayload, null, 2)
                  : "No raw payload stored yet."}
              </pre>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  handleReconcile(selectedPayment.id);
                  setSelectedPayment(null);
                }}
                className="text-xs flex items-center gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Reconcile Now</span>
              </Button>
              <Button size="sm" onClick={() => setSelectedPayment(null)} className="text-xs">
                Close
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
