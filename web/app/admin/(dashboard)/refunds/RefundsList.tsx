"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  Copy,
  Check,
  Eye,
  RefreshCw,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  HandCoins,
  Inbox,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogCloseButton } from "@/components/ui/dialog";
import PageHeader from "@/components/layout/page-header";
import {
  reconcileRefundAction,
  markRefundManualAction,
  retryRefundAction,
  bulkReconcileRefundsAction,
  type RefundManagementResult,
} from "../actions";

interface RefundItem {
  id: string;
  externalId: string;
  provider: string;
  amountIdr: number;
  reason: string;
  status: string;
  rawPayload: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
  payment: {
    id: string;
    externalId: string;
    status: string;
    paymentType: string | null;
    paidAt: string | null;
  } | null;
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
}

interface RefundSummary {
  completedCount: number;
  completedVolume: number;
  processingCount: number;
  pendingVolume: number;
  failedCount: number;
  requestedCount: number;
  manualAttentionCount: number;
  totalRefunds: number;
}

interface RefundsListProps {
  refunds: RefundItem[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  currentStatus: string;
  currentSearch: string;
  summary: RefundSummary;
}

const STATUS_COLORS: Record<string, string> = {
  REQUESTED: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800",
  PROCESSING: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800",
  COMPLETED: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800",
  FAILED: "bg-red-100 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-300 dark:border-red-800",
};

const REASON_LABELS: Record<string, string> = {
  job_rejected: "Job Rejected",
  job_removed: "Job Removed",
  user_request: "User Request",
  other: "Other",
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

function reasonLabel(reason: string): string {
  return REASON_LABELS[reason] ?? reason;
}

export default function RefundsList({
  refunds,
  totalCount,
  currentPage,
  totalPages,
  currentStatus,
  currentSearch,
  summary,
}: RefundsListProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [searchInput, setSearchInput] = useState(currentSearch);
  const [selectedRefund, setSelectedRefund] = useState<RefundItem | null>(null);
  const [manualTarget, setManualTarget] = useState<RefundItem | null>(null);
  const [referenceNote, setReferenceNote] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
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
      router.push(`/admin/refunds?${params.toString()}`);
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

  const runAction = async (action: () => Promise<RefundManagementResult>, refundId: string) => {
    setBusyId(refundId);
    setActionNotice(null);
    try {
      const result = await action();
      if (result.error) {
        setActionNotice({ type: "error", message: result.error });
      } else if (result.success) {
        setActionNotice({ type: "success", message: result.success });
      }
    } catch (err) {
      setActionNotice({
        type: "error",
        message: err instanceof Error ? err.message : "Action failed.",
      });
    } finally {
      setBusyId(null);
      startTransition(() => router.refresh());
    }
  };

  const handleReconcile = (refundId: string) => {
    const formData = new FormData();
    formData.append("refundId", refundId);
    runAction(() => reconcileRefundAction({}, formData), refundId);
  };

  const handleRetry = (refundId: string) => {
    const formData = new FormData();
    formData.append("refundId", refundId);
    runAction(() => retryRefundAction({}, formData), refundId);
  };

  const openManualDialog = (refund: RefundItem) => {
    setManualTarget(refund);
    setReferenceNote("");
  };

  const submitManual = () => {
    if (!manualTarget) return;
    const formData = new FormData();
    formData.append("refundId", manualTarget.id);
    formData.append("referenceNote", referenceNote);
    runAction(() => markRefundManualAction({}, formData), manualTarget.id);
    setManualTarget(null);
  };

  const handleBulkReconcile = async () => {
    setBulkRunning(true);
    setActionNotice(null);
    try {
      const result = await bulkReconcileRefundsAction(refunds.map((r) => r.id));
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
        title="Refunds Management"
        subtitle="Track customer refunds, reconcile gateway settlement, and resolve manual refunds for non-auto-refundable methods (spec §9, §78)."
      />

      {/* Bulk actions */}
      <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3">
        <p className="text-xs text-muted-foreground">
          Bulk action runs for all {refunds.length} refunds on this page.
        </p>
        <Button
          size="sm"
          variant="outline"
          disabled={bulkRunning || isPending || refunds.length === 0}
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

      {/* Refund Summary KPI Cards (§9, §78, AC #19) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-emerald-500 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground text-xs font-medium uppercase tracking-wider">
              Completed
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <div className="text-2xl font-bold text-foreground mt-1">{summary.completedCount}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {formatIdr(summary.completedVolume)} settled (§78)
            </p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-blue-500 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground text-xs font-medium uppercase tracking-wider">
              In Flight
              <HandCoins className="h-4 w-4 text-blue-500" />
            </div>
            <div className="text-2xl font-bold text-foreground mt-1">{summary.processingCount}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {formatIdr(summary.pendingVolume)} pending/processing
            </p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-amber-500 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground text-xs font-medium uppercase tracking-wider">
              Requested
              <AlertCircle className="h-4 w-4 text-amber-500" />
            </div>
            <div className="text-2xl font-bold text-foreground mt-1">{summary.requestedCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Awaiting gateway action</p>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-red-500 shadow-sm">
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-muted-foreground text-xs font-medium uppercase tracking-wider">
              Attention
              <AlertCircle className="h-4 w-4 text-red-500" />
            </div>
            <div className="text-2xl font-bold text-foreground mt-1">{summary.manualAttentionCount}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {summary.failedCount} failed · needs manual action
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="bg-card border border-border rounded-xl p-4 space-y-4 shadow-sm">
        {/* Status Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 text-sm border-b border-border">
          {[
            { id: "ALL", label: "All Refunds", count: summary.totalRefunds },
            { id: "REQUESTED", label: "Requested", count: summary.requestedCount },
            { id: "PROCESSING", label: "Processing", count: summary.processingCount },
            { id: "COMPLETED", label: "Completed", count: summary.completedCount },
            { id: "FAILED", label: "Failed", count: summary.failedCount },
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

        {/* Search */}
        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
          <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search Refund ID, Order ID, company, or contact..."
              className="pl-9 text-sm"
            />
          </form>

          {(currentSearch || currentStatus !== "ALL") && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchInput("");
                updateFilters({ q: null, status: null });
              }}
              className="text-xs text-muted-foreground"
            >
              Reset Filters
            </Button>
          )}
        </div>
      </div>

      {/* Refunds Table */}
      <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            Refund Ledger
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              {totalCount} record{totalCount === 1 ? "" : "s"}
            </span>
          </h2>
        </div>

        {refunds.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Inbox className="h-10 w-10 text-muted-foreground/40" />
            <p className="mt-3 text-sm font-medium text-foreground">No refunds found</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {currentSearch || currentStatus !== "ALL"
                ? "Try adjusting your filters."
                : "Refund entries will appear here after gateway refunds are initiated."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Refund</th>
                  <th className="px-4 py-3 font-medium">Order / Job</th>
                  <th className="px-4 py-3 font-medium">Customer</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Timeline</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {refunds.map((r) => (
                  <tr key={r.id} className="border-b border-border last:border-b-0 hover:bg-secondary/30">
                    <td className="px-4 py-3">
                      <button
                        onClick={() => setSelectedRefund(r)}
                        className="font-mono text-xs font-medium text-foreground hover:text-primary flex items-center gap-1.5"
                      >
                        {r.externalId.slice(0, 14)}…
                        <Copy className="h-3 w-3 text-muted-foreground" />
                      </button>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {reasonLabel(r.reason)} · {r.provider}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {r.payment ? (
                        <div>
                          <div className="font-mono text-xs font-medium text-foreground">{r.payment.externalId}</div>
                          {r.job ? (
                            <div className="text-xs text-muted-foreground mt-0.5 truncate max-w-48">
                              {r.job.company} — {r.job.title}
                            </div>
                          ) : (
                            <div className="text-xs text-muted-foreground mt-0.5">—</div>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs font-medium text-foreground">{r.contactName || "—"}</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{r.contactEmail || r.contactPhone || "—"}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-foreground text-sm">{formatIdr(r.amountIdr)}</div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className={STATUS_COLORS[r.status] ?? ""}>
                        {r.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs text-muted-foreground">
                        Created {formatDate(r.createdAt)}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        Updated {formatDate(r.updatedAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedRefund(r)}
                          disabled={isPending}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        {(r.status === "REQUESTED" || r.status === "FAILED") && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleRetry(r.id)}
                              disabled={busyId === r.id || isPending}
                              title="Re-send the refund request to the payment gateway"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Retry
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleReconcile(r.id)}
                              disabled={busyId === r.id || isPending}
                              title="Re-check gateway settlement status"
                            >
                              <RefreshCw className={`h-3.5 w-3.5 ${busyId === r.id ? "animate-spin" : ""}`} />
                              Reconcile
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openManualDialog(r)}
                              disabled={isPending}
                              title="Mark refunded manually with reference"
                            >
                              <HandCoins className="h-3.5 w-3.5" />
                              Manual
                            </Button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Page {currentPage} of {totalPages}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1 || isPending}
              onClick={() => updateFilters({ page: String(currentPage - 1) })}
            >
              <ChevronLeft className="h-4 w-4" />
              Prev
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages || isPending}
              onClick={() => updateFilters({ page: String(currentPage + 1) })}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Detail Dialog */}
      <Dialog
        open={!!selectedRefund}
        onOpenChange={(open) => {
          if (!open) setSelectedRefund(null);
        }}
      >
        {selectedRefund && (
          <div className="space-y-4 text-sm">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-heading text-lg font-bold text-foreground">Refund Details</h2>
                <p className="text-sm text-muted-foreground break-all">{selectedRefund.externalId}</p>
              </div>
              <DialogCloseButton onClose={() => setSelectedRefund(null)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Status</p>
                <Badge variant="outline" className={`${STATUS_COLORS[selectedRefund.status] ?? ""} mt-1`}>
                  {selectedRefund.status}
                </Badge>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Amount</p>
                <p className="font-bold text-foreground mt-1">{formatIdr(selectedRefund.amountIdr)}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Reason</p>
                <p className="text-foreground mt-1">{reasonLabel(selectedRefund.reason)}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Provider</p>
                <p className="text-foreground mt-1 uppercase">{selectedRefund.provider}</p>
              </div>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Payment</p>
              <div className="mt-1 rounded-lg border border-border p-3 bg-secondary/30">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs">{selectedRefund.payment?.externalId ?? "—"}</span>
                  {selectedRefund.payment && (
                    <button
                      onClick={() => copyToClipboard(selectedRefund.payment!.externalId)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      {copiedId === selectedRefund.payment?.externalId ? (
                        <Check className="h-3.5 w-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  Payment status: {selectedRefund.payment?.status ?? "unknown"} · Paid{" "}
                  {formatDate(selectedRefund.payment?.paidAt ?? null)}
                </div>
              </div>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Job</p>
              {selectedRefund.job ? (
                <div className="mt-1">
                  <Link
                    href={`/jobs/${selectedRefund.job.slug}`}
                    target="_blank"
                    className="text-sm font-medium text-foreground hover:text-primary"
                  >
                    {selectedRefund.job.title}
                  </Link>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {selectedRefund.job.company} · {selectedRefund.job.status}
                  </div>
                </div>
              ) : (
                <p className="text-muted-foreground mt-1">—</p>
              )}
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Contact</p>
              <div className="mt-1 text-xs text-foreground">
                {selectedRefund.contactName || "—"} · {selectedRefund.contactEmail || "—"} ·{" "}
                {selectedRefund.contactPhone || "—"}
              </div>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Gateway Payload</p>
              <pre className="mt-1 max-h-48 overflow-auto rounded-lg border border-border bg-secondary/30 p-3 text-xs">
                {JSON.stringify(selectedRefund.rawPayload ?? {}, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Dialog>

      {/* Manual Refund Dialog */}
      <Dialog
        open={!!manualTarget}
        onOpenChange={(open) => {
          if (!open) setManualTarget(null);
        }}
      >
        {manualTarget && (
          <div className="space-y-4 text-sm">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-heading text-lg font-bold text-foreground">
                  Mark Refund as Manually Settled
                </h2>
                <p className="text-sm text-muted-foreground">
                  Use this when the gateway cannot auto-refund the payment method (e.g. manual bank transfer).
                </p>
              </div>
              <DialogCloseButton onClose={() => setManualTarget(null)} />
            </div>
            <div className="rounded-lg border border-border p-3 bg-secondary/30">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs">{manualTarget.externalId}</span>
                <span className="font-bold text-foreground">{formatIdr(manualTarget.amountIdr)}</span>
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                Customer: {manualTarget.contactName || manualTarget.contactEmail || "—"}
              </div>
            </div>
            <div>
              <label className="text-xs uppercase tracking-wide text-muted-foreground" htmlFor="referenceNote">
                Transfer Reference / Notes (required)
              </label>
              <Input
                id="referenceNote"
                value={referenceNote}
                onChange={(e) => setReferenceNote(e.target.value)}
                placeholder="e.g. BCA transfer ref 88213 on 2026-09-04"
                className="mt-1"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setManualTarget(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={submitManual}
                disabled={!referenceNote.trim() || busyId === manualTarget.id || isPending}
              >
                <Check className="h-3.5 w-3.5" />
                Confirm Manual Refund
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
