"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Eye, Trash2, ExternalLink, ChevronLeft, ChevronRight, MoreVertical, Flag, Plus, Copy, Download, Upload, FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/layout/page-header";
import { removeJob, extendJobExpiration, type JobManagementResult } from "../actions";
import { shortenUrl, copyText } from "@/lib/short-link";

interface Job {
  id: string;
  title: string;
  slug: string;
  company: string;
  category: string;
  location: string;
  status: string;
  packageCode: string;
  tier: "normal" | "featured" | "premium";
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  expiresAt: string | null;
  featuredEnd: string | null;
  managementToken: string;
  riskFlagCount: number;
  riskHigh: boolean;
  riskLabel: string;
}

interface JobsListProps {
  jobs: Job[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  currentStatus: string;
  currentSearch: string;
  validStatuses: string[];
}

const statusColors: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-800",
  PENDING_PAYMENT: "bg-yellow-100 text-yellow-800",
  PENDING_REVIEW: "bg-blue-100 text-blue-800",
  PUBLISHED: "bg-green-100 text-green-800",
  REJECTED: "bg-red-100 text-red-800",
  EXPIRED: "bg-orange-100 text-orange-800",
  REMOVED: "bg-gray-100 text-gray-600",
};

const statusLabels: Record<string, string> = {
  DRAFT: "Draft",
  PENDING_PAYMENT: "Pending Payment",
  PENDING_REVIEW: "Pending Review",
  PUBLISHED: "Published",
  REJECTED: "Rejected",
  EXPIRED: "Expired",
  REMOVED: "Removed",
};

export default function JobsList({
  jobs,
  totalCount,
  currentPage,
  totalPages,
  currentStatus,
  currentSearch,
  validStatuses,
}: JobsListProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [searchInput, setSearchInput] = useState(currentSearch);
  const [actionResult, setActionResult] = useState<JobManagementResult>({});
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  // Viewport coordinates for the fixed-position action menu. Derived from the
  // trigger button's rect on open so the menu renders OUTSIDE the list's
  // scroll container (the old in-cell absolute popup was clipped by
  // `overflow-x-auto` — see the menu markup below the closing </main>).
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(null);

  const updateFilters = (params: URLSearchParams) => {
    const query = params.toString();
    router.push(`/admin/jobs${query ? `?${query}` : ""}`);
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
    if (status) {
      params.set("status", status);
    } else {
      params.delete("status");
    }
    params.delete("page");
    updateFilters(params);
  };

  const handlePageChange = (page: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", String(page));
    updateFilters(params);
  };

  const handleRemove = async (jobId: string) => {
    if (!confirm("Remove this job? This cannot be undone.")) return;
    const formData = new FormData();
    formData.append("jobId", jobId);
    formData.append("reason", "Removed by admin");
    const result = await removeJob({}, formData);
    setActionResult(result);
    if (!result.error) router.refresh();
  };

  const handleExtend = async (jobId: string) => {
    const formData = new FormData();
    formData.append("jobId", jobId);
    formData.append("days", "30");
    const result = await extendJobExpiration({}, formData);
    setActionResult(result);
    if (!result.error) router.refresh();
  };

  const copyManageLink = async (token: string) => {
    const full = `${window.location.origin}/manage/job/${token}`;
    const short = await shortenUrl(full);
    const ok = await copyText(short ?? full);
    return ok;
  };

  const closeDropdown = () => {
    setOpenDropdown(null);
    setMenuPos(null);
  };

  // --- xlsx import/export -------------------------------------------------
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importResult, setImportResult] = useState<{ created: number; failed: { row: number; error: string }[] } | null>(null);
  const [importError, setImportError] = useState("");

  const exportHref = (() => {
    const p = new URLSearchParams();
    if (currentStatus) p.set("status", currentStatus);
    if (currentSearch) p.set("search", currentSearch);
    const q = p.toString();
    return `/admin/jobs/export${q ? `?${q}` : ""}`;
  })();

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setImportBusy(true);
    setImportError("");
    setImportResult(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/admin/jobs/import", { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        created?: number;
        failed?: { row: number; error: string }[];
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setImportError(json.error ? `Import failed: ${json.error}` : "Import failed. Please try again.");
      } else {
        setImportResult({ created: json.created ?? 0, failed: json.failed ?? [] });
        router.refresh();
      }
    } catch {
      setImportError("Import failed. Please try again.");
    } finally {
      setImportBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  // The job whose action menu is currently open (used by the fixed overlay).
  const activeJob = jobs.find((j) => j.id === openDropdown);

  return (
    <>
      <PageHeader title="Job Management" subtitle={`Total: ${totalCount} jobs`}>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={exportHref}
            download
            className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary"
          >
            <Download className="h-4 w-4" /> Export (.xlsx)
          </a>
          <a
            href="/admin/jobs/template"
            download="jobs-import-template.xlsx"
            className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary"
          >
            <FileSpreadsheet className="h-4 w-4" /> Template (.xlsx)
          </a>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={importBusy}
            className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary disabled:opacity-60"
          >
            <Upload className="h-4 w-4" /> {importBusy ? "Importing…" : "Import (.xlsx)"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="hidden"
            onChange={(e) => void handleImportFile(e.target.files?.[0])}
          />
          <Link href="/admin/jobs/new" className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            <Plus className="h-4 w-4" /> New Job
          </Link>
          <form onSubmit={handleSearch} className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input type="search" placeholder="Search title or company..." value={searchInput} onChange={(e) => setSearchInput(e.target.value)} className="pl-9 w-64" />
            </div>
            <Button type="submit" variant="outline" size="sm">Search</Button>
          </form>
        </div>
      </PageHeader>
      {(importResult || importError) && (
        <div className="container-page pt-4">
          <div className="rounded-xl border border-border bg-card p-4">
            {importError ? (
              <p className="text-sm font-medium text-destructive">{importError}</p>
            ) : importResult ? (
              <div className="space-y-2">
                <p className="text-sm font-semibold text-foreground">
                  Import selesai: {importResult.created} dibuat sebagai DRAFT
                  {importResult.failed.length ? `, ${importResult.failed.length} gagal` : ""}.
                </p>
                {importResult.failed.length > 0 && (
                  <ul className="max-h-40 space-y-1 overflow-auto text-xs text-muted-foreground">
                    {importResult.failed.map((f) => (
                      <li key={f.row}>
                        Baris {f.row}: {f.error}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}
      <main className="container-page py-8">
        <div className="flex flex-wrap gap-2 mb-6">
          <Button variant={currentStatus === "" ? "default" : "outline"} size="sm" onClick={() => handleStatusFilter("")}>All ({totalCount})</Button>
          {validStatuses.map((status) => (
            <Button key={status} variant={currentStatus === status ? "default" : "outline"} size="sm" onClick={() => handleStatusFilter(status)}>{statusLabels[status] ?? status}</Button>
          ))}
        </div>
        {actionResult.error && <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{actionResult.error}</div>}
        {actionResult.success && <div className="mb-4 p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm">{actionResult.success}</div>}
        <Card><CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-border">
                <th className="text-left p-4 font-semibold text-sm text-muted-foreground">Job</th>
                <th className="text-left p-4 font-semibold text-sm text-muted-foreground hidden md:table-cell">Category</th>
                <th className="text-left p-4 font-semibold text-sm text-muted-foreground hidden lg:table-cell">Location</th>
                <th className="text-center p-4 font-semibold text-sm text-muted-foreground">Status</th>
                <th className="text-center p-4 font-semibold text-sm text-muted-foreground hidden sm:table-cell">Package</th>
                <th className="text-left p-4 font-semibold text-sm text-muted-foreground hidden xl:table-cell">Expires</th>
                <th className="text-right p-4 font-semibold text-sm text-muted-foreground">Actions</th>
              </tr></thead>
              <tbody className="divide-y divide-border">
                {jobs.length === 0 ? (
                  <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">No jobs found.</td></tr>
                ) : jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-secondary/50">
                    <td className="p-4"><div className="max-w-xs"><p className="font-medium text-sm truncate">{job.title}</p><p className="text-xs text-muted-foreground truncate">{job.company}</p></div></td>
                    <td className="p-4 text-sm hidden md:table-cell">{job.category}</td>
                    <td className="p-4 text-sm text-muted-foreground hidden lg:table-cell">{job.location || "—"}</td>
                    <td className="p-4 text-center">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[job.status] ?? "bg-gray-100 text-gray-800"}`}>{statusLabels[job.status] ?? job.status}</span>
                      {job.riskFlagCount > 0 && (
                        <span
                          title={`Open risk flags: ${job.riskLabel}`}
                          className={`ml-1.5 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-medium ${job.riskHigh ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}
                        >
                          <Flag className="h-3 w-3" aria-hidden="true" /> {job.riskFlagCount}
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-center hidden sm:table-cell"><Badge variant={job.tier === "premium" ? "default" : job.tier === "featured" ? "secondary" : "outline"}>{job.packageCode}</Badge></td>
                    <td className="p-4 text-sm text-muted-foreground hidden xl:table-cell">{job.expiresAt ? new Date(job.expiresAt).toLocaleDateString("id-ID") : "—"}</td>
                    <td className="p-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        aria-label="Job actions"
                        onClick={(e) => {
                          if (openDropdown === job.id) {
                            closeDropdown();
                            return;
                          }
                          const rect = e.currentTarget.getBoundingClientRect();
                          setOpenDropdown(job.id);
                          // Position the overlay menu just below the clicked
                          // button, in viewport coordinates (escapes clipping).
                          setMenuPos({ top: rect.bottom + 4, right: Math.max(8, window.innerWidth - rect.right) });
                        }}
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent></Card>
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-6">
            <p className="text-sm text-muted-foreground">Page {currentPage} of {totalPages}</p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => handlePageChange(currentPage - 1)} disabled={currentPage <= 1}><ChevronLeft className="h-4 w-4" />Previous</Button>
              <Button variant="outline" size="sm" onClick={() => handlePageChange(currentPage + 1)} disabled={currentPage >= totalPages}>Next<ChevronRight className="h-4 w-4" /></Button>
            </div>
          </div>
        )}
      </main>

      {/* Job action menu — rendered OUTSIDE the list/table scroll container
          (`.overflow-x-auto` clips in-cell absolute popups). Position fixed,
          anchored to the clicked button's viewport rect; backdrop closes it. */}
      {activeJob && menuPos && (
        <div className="fixed inset-0 z-50" role="presentation">
          <div className="absolute inset-0" onClick={closeDropdown} aria-hidden="true" />
          <div
            className="absolute w-44 rounded-lg border border-border bg-background shadow-lg py-1"
            style={{ top: `${menuPos.top}px`, right: `${menuPos.right}px` }}
            role="menu"
            aria-label="Job actions"
          >
            {activeJob.slug && (
              <Link href={`/jobs/${activeJob.slug}`} target="_blank" rel="noopener noreferrer" className="flex items-center px-3 py-2 text-sm text-foreground hover:bg-secondary" onClick={closeDropdown}>
                <Eye className="h-4 w-4 mr-2" />
                View
              </Link>
            )}
            {activeJob.status === "PUBLISHED" && (
              <button onClick={() => { handleExtend(activeJob.id); closeDropdown(); }} className="flex w-full items-center px-3 py-2 text-sm text-foreground hover:bg-secondary">
                <ExternalLink className="h-4 w-4 mr-2" />
                Extend 30 Days
              </button>
            )}
            <button onClick={async () => { await copyManageLink(activeJob.managementToken); closeDropdown(); }} className="flex w-full items-center px-3 py-2 text-sm text-foreground hover:bg-secondary">
              <Copy className="h-4 w-4 mr-2" />
              Copy Link
            </button>
            <button onClick={() => { handleRemove(activeJob.id); closeDropdown(); }} className="flex w-full items-center px-3 py-2 text-sm text-destructive hover:bg-secondary">
              <Trash2 className="h-4 w-4 mr-2" />
              Remove
            </button>
          </div>
        </div>
      )}
    </>
  );
}
