"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  AlertTriangle,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  Clock,
  Building2,
  MapPin,
  ExternalLink,
  MessageCircle,
  Mail,
  Trash2,
  ChevronLeft,
  ChevronRight,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/layout/page-header";
import {
  dismissReport,
  markReportReviewing,
  resolveReport,
  removeJobFromReport,
  type ReportManagementResult,
} from "../actions";

interface ReportItem {
  id: string;
  reason: string;
  details: string | null;
  reporterContact: string | null;
  status: "OPEN" | "REVIEWING" | "RESOLVED" | "DISMISSED";
  createdAt: string;
  resolvedAt: string | null;
  resolvedBy: string | null;
  job: {
    id: string;
    title: string;
    slug: string;
    company: string;
    area: string | null;
    locationName: string;
    categoryName: string;
    status: string;
    publicationStart: string | null;
    publicationEnd: string | null;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
  } | null;
}

interface ReportsListProps {
  reports: ReportItem[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  currentStatus: string;
  currentReason: string;
  currentSearch: string;
  statusCounts: {
    open: number;
    reviewing: number;
    resolved: number;
    dismissed: number;
  };
}

const REASON_METADATA: Record<string, { label: string; color: string; icon: typeof AlertTriangle }> = {
  scam: { label: "Scam / Penipuan", color: "bg-red-100 text-red-800 border-red-200", icon: ShieldAlert },
  fake_vacancy: { label: "Fake Vacancy / Lowongan Palsu", color: "bg-red-100 text-red-800 border-red-200", icon: ShieldAlert },
  prohibited_content: { label: "Prohibited Content / Konten Dilarang", color: "bg-orange-100 text-orange-800 border-orange-200", icon: AlertTriangle },
  misleading_salary: { label: "Misleading Salary / Gaji Menyesatkan", color: "bg-amber-100 text-amber-800 border-amber-200", icon: AlertTriangle },
  discrimination: { label: "Discrimination / Diskriminasi", color: "bg-amber-100 text-amber-800 border-amber-200", icon: AlertTriangle },
  incorrect_information: { label: "Incorrect Information / Info Salah", color: "bg-yellow-100 text-yellow-800 border-yellow-200", icon: AlertTriangle },
  expired_vacancy: { label: "Expired Vacancy / Lowongan Kedaluwarsa", color: "bg-blue-100 text-blue-800 border-blue-200", icon: Clock },
  other: { label: "Other / Lainnya", color: "bg-gray-100 text-gray-800 border-gray-200", icon: AlertTriangle },
};

const JOB_STATUS_COLORS: Record<string, string> = {
  PUBLISHED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  REMOVED: "bg-gray-200 text-gray-700 border-gray-300",
  REJECTED: "bg-red-100 text-red-800 border-red-200",
  EXPIRED: "bg-amber-100 text-amber-800 border-amber-200",
  PENDING_REVIEW: "bg-blue-100 text-blue-800 border-blue-200",
  PENDING_PAYMENT: "bg-yellow-100 text-yellow-800 border-yellow-200",
};

export default function ReportsList({
  reports,
  totalCount,
  currentPage,
  totalPages,
  currentStatus,
  currentReason,
  currentSearch,
  statusCounts,
}: ReportsListProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchInput, setSearchInput] = useState(currentSearch);
  const [actionFeedback, setActionFeedback] = useState<ReportManagementResult>({});
  const [isPending, startTransition] = useTransition();

  const updateFilters = (params: URLSearchParams) => {
    const query = params.toString();
    router.push(`/admin/reports${query ? `?${query}` : ""}`);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams(searchParams.toString());
    if (searchInput.trim()) {
      params.set("search", searchInput.trim());
    } else {
      params.delete("search");
    }
    params.delete("page");
    updateFilters(params);
  };

  const handleStatusFilter = (status: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (status && status !== "OPEN") {
      params.set("status", status);
    } else if (status === "OPEN") {
      params.delete("status");
    }
    params.delete("page");
    updateFilters(params);
  };

  const handleReasonFilter = (reason: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (reason) {
      params.set("reason", reason);
    } else {
      params.delete("reason");
    }
    params.delete("page");
    updateFilters(params);
  };

  const handlePageChange = (newPage: number) => {
    const params = new URLSearchParams(searchParams.toString());
    if (newPage > 1) {
      params.set("page", newPage.toString());
    } else {
      params.delete("page");
    }
    updateFilters(params);
  };

  const executeAction = (actionFn: (prev: ReportManagementResult, fd: FormData) => Promise<ReportManagementResult>, formData: FormData) => {
    setActionFeedback({});
    startTransition(async () => {
      const res = await actionFn({}, formData);
      setActionFeedback(res);
      router.refresh();
    });
  };

  const onDismiss = (reportId: string) => {
    if (!confirm("Are you sure you want to dismiss this report?")) return;
    const fd = new FormData();
    fd.append("reportId", reportId);
    executeAction(dismissReport, fd);
  };

  const onMarkReviewing = (reportId: string) => {
    const fd = new FormData();
    fd.append("reportId", reportId);
    executeAction(markReportReviewing, fd);
  };

  const onResolve = (reportId: string) => {
    const fd = new FormData();
    fd.append("reportId", reportId);
    executeAction(resolveReport, fd);
  };

  const onRemoveJob = (reportId: string, jobId: string, jobTitle: string) => {
    const reason = prompt(`Remove job "${jobTitle}" from the public site? Enter an audit reason:`, "Violated site policies based on visitor report");
    if (!reason) return;
    const fd = new FormData();
    fd.append("reportId", reportId);
    fd.append("jobId", jobId);
    fd.append("reason", reason);
    executeAction(removeJobFromReport, fd);
  };

  const formatWhatsAppUrl = (phone: string, jobTitle: string) => {
    let clean = phone.replace(/[^0-9]/g, "");
    if (clean.startsWith("0")) clean = "62" + clean.slice(1);
    if (!clean.startsWith("62")) clean = "62" + clean;
    const text = encodeURIComponent(`Halo, saya admin BaliKerja terkait laporan mengenai lowongan: "${jobTitle}".`);
    return `https://wa.me/${clean}?text=${text}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports Management"
        subtitle="Review, investigate, and take action on visitor-reported vacancies."
      />

      {/* Action notifications */}
      {actionFeedback.success && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{actionFeedback.success}</span>
        </div>
      )}
      {actionFeedback.error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-800 flex items-center gap-2">
          <XCircle className="h-4 w-4 shrink-0 text-red-600" />
          <span>{actionFeedback.error}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-4">
        <button
          onClick={() => handleStatusFilter("OPEN")}
          className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
            currentStatus === "OPEN"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "bg-secondary text-muted-foreground hover:text-foreground"
          }`}
        >
          <span>Open</span>
          <span className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${currentStatus === "OPEN" ? "bg-primary-foreground/20 text-white" : "bg-background text-muted-foreground"}`}>
            {statusCounts.open}
          </span>
        </button>

        <button
          onClick={() => handleStatusFilter("REVIEWING")}
          className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
            currentStatus === "REVIEWING"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "bg-secondary text-muted-foreground hover:text-foreground"
          }`}
        >
          <span>In Review</span>
          <span className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${currentStatus === "REVIEWING" ? "bg-primary-foreground/20 text-white" : "bg-background text-muted-foreground"}`}>
            {statusCounts.reviewing}
          </span>
        </button>

        <button
          onClick={() => handleStatusFilter("RESOLVED")}
          className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
            currentStatus === "RESOLVED"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "bg-secondary text-muted-foreground hover:text-foreground"
          }`}
        >
          <span>Resolved</span>
          <span className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${currentStatus === "RESOLVED" ? "bg-primary-foreground/20 text-white" : "bg-background text-muted-foreground"}`}>
            {statusCounts.resolved}
          </span>
        </button>

        <button
          onClick={() => handleStatusFilter("DISMISSED")}
          className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
            currentStatus === "DISMISSED"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "bg-secondary text-muted-foreground hover:text-foreground"
          }`}
        >
          <span>Dismissed</span>
          <span className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${currentStatus === "DISMISSED" ? "bg-primary-foreground/20 text-white" : "bg-background text-muted-foreground"}`}>
            {statusCounts.dismissed}
          </span>
        </button>

        <button
          onClick={() => handleStatusFilter("ALL")}
          className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
            currentStatus === "ALL"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "bg-secondary text-muted-foreground hover:text-foreground"
          }`}
        >
          <span>All Reports</span>
        </button>
      </div>

      {/* Filters row: Search & Reason */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <form onSubmit={handleSearch} className="flex gap-2 w-full sm:max-w-md">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search by job title or company..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button type="submit" variant="secondary" size="sm">
            Search
          </Button>
        </form>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Reason:</span>
          <select
            value={currentReason}
            onChange={(e) => handleReasonFilter(e.target.value)}
            className="rounded-lg border border-input bg-background px-3 py-1.5 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
          >
            <option value="">All Reasons</option>
            <option value="scam">Scam / Penipuan</option>
            <option value="fake_vacancy">Fake Vacancy / Palsu</option>
            <option value="misleading_salary">Misleading Salary</option>
            <option value="prohibited_content">Prohibited Content</option>
            <option value="discrimination">Discrimination</option>
            <option value="incorrect_information">Incorrect Information</option>
            <option value="expired_vacancy">Expired Vacancy</option>
            <option value="other">Other / Lainnya</option>
          </select>
        </div>
      </div>

      {/* Reports list */}
      {reports.length === 0 ? (
        <Card className="py-16 text-center border-dashed">
          <CardContent className="space-y-3">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500/80" />
            <h3 className="font-heading text-lg font-bold">No reports found</h3>
            <p className="text-sm text-muted-foreground max-w-sm mx-auto">
              {currentStatus === "OPEN"
                ? "There are currently no open reports pending review. The moderation queue is clean!"
                : "No reports match the selected filters."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {reports.map((report) => {
            const reasonMeta = REASON_METADATA[report.reason] || {
              label: report.reason,
              color: "bg-gray-100 text-gray-800 border-gray-200",
              icon: AlertTriangle,
            };
            const ReasonIcon = reasonMeta.icon;
            const job = report.job;

            return (
              <Card key={report.id} className="overflow-hidden border border-border/80 shadow-sm transition-all hover:border-primary/30">
                <div className="border-b border-border/50 bg-secondary/30 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className={`flex items-center gap-1 font-medium ${reasonMeta.color}`}>
                      <ReasonIcon className="h-3 w-3 shrink-0" />
                      <span>{reasonMeta.label}</span>
                    </Badge>

                    <Badge
                      variant="outline"
                      className={`text-xs ${
                        report.status === "OPEN"
                          ? "bg-red-50 text-red-700 border-red-200"
                          : report.status === "REVIEWING"
                          ? "bg-blue-50 text-blue-700 border-blue-200"
                          : report.status === "RESOLVED"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-gray-100 text-gray-600 border-gray-200"
                      }`}
                    >
                      {report.status}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" />
                    <span>Reported on {new Date(report.createdAt).toLocaleString()}</span>
                  </div>
                </div>

                <CardContent className="p-5 space-y-4">
                  {/* Reporter details */}
                  <div className="rounded-lg bg-secondary/40 p-3.5 border border-border/60">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">
                      Reporter Testimony
                    </p>
                    <p className="text-sm text-foreground whitespace-pre-line">
                      {report.details ? `"${report.details}"` : <span className="italic text-muted-foreground">No additional details provided by reporter.</span>}
                    </p>
                    {report.reporterContact && (
                      <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
                        <span className="font-medium">Reporter contact:</span> {report.reporterContact}
                      </p>
                    )}
                  </div>

                  {/* Associated Job Info */}
                  {job ? (
                    <div className="rounded-lg border border-border p-4 bg-background space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/50 pb-2.5">
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-heading text-base font-bold text-foreground">
                              {job.title}
                            </h4>
                            <Badge variant="outline" className={`text-xs ${JOB_STATUS_COLORS[job.status] || ""}`}>
                              Job: {job.status}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                            <span className="flex items-center gap-1">
                              <Building2 className="h-3.5 w-3.5" />
                              {job.company}
                            </span>
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {[job.area, job.locationName].filter(Boolean).join(", ") || "Bali"}
                            </span>
                            <span>Category: {job.categoryName}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {job.status === "PUBLISHED" && job.slug && (
                            <Link
                              href={`/jobs/${job.slug}`}
                              target="_blank"
                              className="inline-flex items-center gap-1 text-xs text-primary hover:underline font-medium"
                            >
                              <span>Public Page</span>
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          )}
                          <Link
                            href={`/admin/jobs?search=${encodeURIComponent(job.title)}`}
                            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                          >
                            <span>Manage in Jobs</span>
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>

                      {/* Employer Contact details */}
                      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">Employer Contact:</span>
                        <span>{job.contactName || "—"}</span>
                        {job.contactEmail && (
                          <a
                            href={`mailto:${job.contactEmail}`}
                            className="flex items-center gap-1 text-primary hover:underline"
                          >
                            <Mail className="h-3 w-3" />
                            {job.contactEmail}
                          </a>
                        )}
                        {job.contactPhone && (
                          <a
                            href={formatWhatsAppUrl(job.contactPhone, job.title)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-emerald-600 font-medium hover:underline"
                          >
                            <MessageCircle className="h-3 w-3" />
                            <span>WhatsApp ({job.contactPhone})</span>
                          </a>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-muted/50 rounded-lg text-xs text-muted-foreground">
                      Associated job has been deleted or cannot be found.
                    </div>
                  )}

                  {/* Resolution details if already processed */}
                  {(report.status === "RESOLVED" || report.status === "DISMISSED") && (
                    <div className="text-xs text-muted-foreground flex items-center gap-2 pt-1 border-t border-border/40">
                      <UserCheck className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>
                        Marked as {report.status} by <strong>{report.resolvedBy || "Admin"}</strong>
                        {report.resolvedAt && ` on ${new Date(report.resolvedAt).toLocaleString()}`}
                      </span>
                    </div>
                  )}

                  {/* Moderator actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                    {report.status === "OPEN" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => onMarkReviewing(report.id)}
                      >
                        Mark In Review
                      </Button>
                    )}

                    {(report.status === "OPEN" || report.status === "REVIEWING") && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isPending}
                          onClick={() => onDismiss(report.id)}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          Dismiss Report
                        </Button>

                        {job && job.status !== "REMOVED" && (
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={isPending}
                            onClick={() => onRemoveJob(report.id, job.id, job.title)}
                            className="flex items-center gap-1"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Remove Job</span>
                          </Button>
                        )}

                        <Button
                          size="sm"
                          variant="default"
                          disabled={isPending}
                          onClick={() => onResolve(report.id)}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                          Resolve Report
                        </Button>
                      </>
                    )}

                    {(report.status === "RESOLVED" || report.status === "DISMISSED") && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => onMarkReviewing(report.id)}
                      >
                        Re-open Report
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border pt-4">
          <p className="text-xs text-muted-foreground">
            Showing {(currentPage - 1) * 20 + 1} to {Math.min(currentPage * 20, totalCount)} of {totalCount} reports
          </p>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1 || isPending}
              onClick={() => handlePageChange(currentPage - 1)}
              className="gap-1"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Previous</span>
            </Button>

            <span className="text-xs text-muted-foreground">
              Page {currentPage} of {totalPages}
            </span>

            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages || isPending}
              onClick={() => handlePageChange(currentPage + 1)}
              className="gap-1"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
