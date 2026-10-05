"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Eye, Trash2, ExternalLink, ChevronLeft, ChevronRight, MoreVertical, Flag, Plus, Pencil, Copy, Download, Upload, FileSpreadsheet, Rocket, ClipboardCheck, Loader2, AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogCloseButton } from "@/components/ui/dialog";
import PageHeader from "@/components/layout/page-header";
import { removeJob, extendJobExpiration, publishDraftJob, publishAllDraftJobs, type JobManagementResult } from "../actions";
import { shortenUrl, copyText } from "@/lib/short-link";
import { titlesLabel } from "@/lib/job-titles";
// Type-only import — erased at build time, so the server-only import planner
// module never reaches the client bundle.
import type { JobsImportPreview } from "@/lib/admin/jobs-import";

interface Job {
  id: string;
  title: string;
  /** Every advertised role, primary first (migration 025). */
  titles: string[];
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
  draftCount: number;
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

/** Friendly text for the workbook-level error codes the import routes return. */
const IMPORT_ERROR_TEXT: Record<string, string> = {
  INVALID_XLSX: "That file isn't a readable .xlsx workbook. Re-save it as .xlsx and upload again.",
  EMPTY_WORKBOOK: "The workbook has no sheets.",
  NO_ROWS: "No data rows found below the header row.",
  FILE_REQUIRED: "Choose an .xlsx file first.",
  FILE_TOO_LARGE: "The file is larger than 5 MB. Split it and import in batches.",
  INVALID_FORM: "The upload could not be read. Please try again.",
  UNAUTHORIZED: "Your session expired. Sign in again.",
  UNKNOWN: "Import failed. Please try again.",
};

function importErrorText(json: { error?: string; count?: number; limit?: number }): string {
  const code = (json.error ?? "").split(":")[0] || "UNKNOWN";
  if (code === "TOO_MANY_ROWS") {
    const limit = json.limit ?? 200;
    return `Too many rows${json.count ? ` (${json.count})` : ""} — the limit is ${limit} rows per file. Split the workbook into smaller files and import in batches.`;
  }
  return IMPORT_ERROR_TEXT[code] ?? `Import failed (${code}).`;
}

/**
 * True when a job bought a featured/premium package but its paid featured
 * window has already elapsed.
 *
 * Such a job is displayed as a plain card: the public tier is derived from
 * `featured_end > now` (public-jobs.ts), so it is no longer badged, pinned or
 * on the homepage even though the package column still reads FEATURED/PREMIUM.
 * Surfacing it here lets an admin spot that and re-grant with Extend.
 */
function featuredEnded(job: Job): boolean {
  if (job.tier === "normal") return false;
  if (!job.featuredEnd) return false;
  return Date.parse(job.featuredEnd) < Date.now();
}

/** Tooltip explaining the marker, with the date the window closed. */
function featuredEndDetail(job: Job): string {
  if (!job.featuredEnd) return "";
  const ended = new Date(job.featuredEnd).toLocaleDateString("id-ID");
  return (
    "Paket " + job.packageCode + " berakhir " + ended +
    ". Lowongan tidak lagi ditampilkan sebagai unggulan. Gunakan Extend untuk menambah kembali."
  );
}
export default function JobsList({
  jobs,
  totalCount,
  draftCount,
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
  // The action menu renders in a fixed overlay OUTSIDE the list's scroll
  // container (an in-cell absolute popup gets clipped by `overflow-x-auto`).
  // `menuAnchor` holds the trigger button's viewport rect; `menuStyle` is the
  // resolved position once the menu's real height is known, so it can flip
  // upward when there is no room below and never leaves the viewport.
  const [menuAnchor, setMenuAnchor] = useState<{ top: number; bottom: number; right: number } | null>(null);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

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
    setMenuAnchor(null);
    setMenuStyle(null);
  };

  const handlePublish = async (jobId: string) => {
    const formData = new FormData();
    formData.append("jobId", jobId);
    const result = await publishDraftJob({}, formData);
    setActionResult(result);
    if (!result.error) router.refresh();
  };

  const handlePublishAll = async () => {
    if (!confirm(`Publish all ${draftCount} draft job${draftCount === 1 ? "" : "s"}? They go live on the public site immediately.`)) {
      return;
    }
    setPublishAllBusy(true);
    try {
      const result = await publishAllDraftJobs();
      setActionResult(result);
      if (!result.error) router.refresh();
    } finally {
      setPublishAllBusy(false);
    }
  };

  // Place the fixed action menu: measure its real height, then open downward
  // when it fits, upward when there is more room above, and clamp/scroll as a
  // last resort — so it is always fully on screen and clickable.
  useEffect(() => {
    if (!openDropdown || !menuAnchor) {
      setMenuStyle(null);
      return;
    }
    const el = menuRef.current;
    if (!el) return;
    const MARGIN = 8;
    const GAP = 4;
    const height = el.offsetHeight;
    const viewportH = window.innerHeight;
    const right = Math.max(MARGIN, menuAnchor.right);

    if (height > viewportH - MARGIN * 2) {
      setMenuStyle({ top: MARGIN, right, maxHeight: viewportH - MARGIN * 2, overflowY: "auto" });
      return;
    }
    const spaceBelow = viewportH - menuAnchor.bottom - GAP - MARGIN;
    const spaceAbove = menuAnchor.top - GAP - MARGIN;
    if (height <= spaceBelow || spaceBelow >= spaceAbove) {
      setMenuStyle({ top: Math.min(menuAnchor.bottom + GAP, viewportH - MARGIN - height), right });
    } else {
      setMenuStyle({ bottom: Math.max(MARGIN, viewportH - menuAnchor.top + GAP), right });
    }
  }, [openDropdown, menuAnchor]);

  // Close on scroll/resize/Escape so the fixed menu never detaches from its row.
  useEffect(() => {
    if (!openDropdown) return;
    const close = () => {
      setOpenDropdown(null);
      setMenuAnchor(null);
      setMenuStyle(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [openDropdown]);

  // --- xlsx import/export -------------------------------------------------
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [publishAllBusy, setPublishAllBusy] = useState(false);
  const [importResult, setImportResult] = useState<{ created: number; failed: { row: number; error: string }[] } | null>(null);
  // Import preview: the picked file is held here so "Continue" posts the EXACT
  // workbook that was validated — nothing is written until the admin confirms.
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<JobsImportPreview | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState("");

  const exportHref = (() => {
    const p = new URLSearchParams();
    if (currentStatus) p.set("status", currentStatus);
    if (currentSearch) p.set("search", currentSearch);
    const q = p.toString();
    return `/admin/jobs/export${q ? `?${q}` : ""}`;
  })();

  /**
   * Step 1 of the import: dry-run the workbook and open the preview modal.
   * Nothing is written until the admin presses "Continue".
   */
  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    setPendingFile(file);
    setImportResult(null);
    setPreview(null);
    setPreviewError("");
    setPreviewBusy(true);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/admin/jobs/import/preview", { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        preview?: JobsImportPreview;
        error?: string;
        count?: number;
        limit?: number;
      };
      if (!res.ok || !json.ok || !json.preview) {
        setPreviewError(importErrorText(json));
        setPendingFile(null);
      } else {
        setPreview(json.preview);
      }
    } catch {
      setPreviewError("Could not read that file. Please try again.");
      setPendingFile(null);
    } finally {
      setPreviewBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  /** Step 2: the admin confirmed — import the workbook that was previewed.
   *
   * The upload runs in SMALL CHUNKS (each POST is its own server invocation —
   * the app runs on Cloudflare Workers, where one invocation has a hard
   * subrequest cap, so a single big import would fail partway with
   * "Too many subrequests"). Only the rows the preview validated are sent.
   */
  const IMPORT_CHUNK = 5;
  const confirmImport = async () => {
    if (!pendingFile || !preview) return;
    setImportBusy(true);
    setPreviewError("");
    try {
      const validRows = preview.rows.filter((r) => r.valid).map((r) => r.row);
      let totalCreated = 0;
      const allFailed: { row: number; error: string }[] = [];
      let chunkNo = 0;
      const chunkTotal = Math.max(1, Math.ceil(validRows.length / IMPORT_CHUNK));
      for (let i = 0; i < validRows.length; i += IMPORT_CHUNK) {
        chunkNo += 1;
        const slice = validRows.slice(i, i + IMPORT_CHUNK);
        const body = new FormData();
        body.append("file", pendingFile);
        body.append("rows", JSON.stringify(slice));
        const res = await fetch("/admin/jobs/import", { method: "POST", body });
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          created?: number;
          failed?: { row: number; error: string }[];
          error?: string;
          count?: number;
          limit?: number;
        };
        if (!res.ok || !json.ok) {
          setPreviewError(
            `Import stopped at batch ${chunkNo}/${chunkTotal}. ` + importErrorText(json),
          );
          setImportBusy(false);
          return;
        }
        totalCreated += json.created ?? 0;
        allFailed.push(...(json.failed ?? []));
      }
      setImportResult({ created: totalCreated, failed: allFailed });
      setPreview(null);
      setPendingFile(null);
      router.refresh();
    } catch {
      setPreviewError("Import failed. Please try again.");
    } finally {
      setImportBusy(false);
    }
  };

  /** Cancel the preview so the admin can fix the spreadsheet and upload again. */
  const cancelPreview = () => {
    setPreview(null);
    setPendingFile(null);
    setPreviewError("");
  };

  const pickAnotherFile = () => {
    cancelPreview();
    fileRef.current?.click();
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
            disabled={importBusy || previewBusy}
            className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary disabled:opacity-60"
          >
            <Upload className="h-4 w-4" />
            {previewBusy ? "Checking file…" : importBusy ? "Importing…" : "Import (.xlsx)"}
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
      {/* Draft review banner — imported XLSX jobs are created as DRAFT and stay
          hidden until published, so surface them (and the one-click publish). */}
      {draftCount > 0 && (
        <div className="container-page pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <div>
              <p className="text-sm font-semibold text-amber-900">
                {draftCount} draft job{draftCount === 1 ? "" : "s"} waiting to be published
              </p>
              <p className="text-xs text-amber-800">
                Drafts are hidden from the public site. Review each one, fix anything the import flagged, then publish.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/admin/jobs?status=DRAFT"
                className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-background px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary"
              >
                <ClipboardCheck className="h-4 w-4" /> Review drafts
              </Link>
              <button
                type="button"
                onClick={() => void handlePublishAll()}
                disabled={publishAllBusy}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                {publishAllBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
                {publishAllBusy ? "Publishing…" : `Publish all (${draftCount})`}
              </button>
            </div>
          </div>
        </div>
      )}
      {(importResult || previewError) && (
        <div className="container-page pt-4">
          <div className="rounded-xl border border-border bg-card p-4">
            {previewError ? (
              <p className="text-sm font-medium text-destructive">{previewError}</p>
            ) : importResult ? (
              <div className="space-y-2">
                <p className="text-sm font-semibold text-foreground">
                  Import finished: {importResult.created} job{importResult.created === 1 ? "" : "s"} created as DRAFT
                  {importResult.failed.length ? `, ${importResult.failed.length} row${importResult.failed.length === 1 ? "" : "s"} skipped` : ""}.
                </p>
                <p className="text-xs text-muted-foreground">
                  Drafts stay hidden until you review and publish them — use the banner above or the “Review &amp; publish”
                  action on each row.
                </p>
                {importResult.failed.length > 0 && (
                  <ul className="max-h-40 space-y-1 overflow-auto text-xs text-muted-foreground">
                    {importResult.failed.map((f) => (
                      <li key={f.row}>
                        Row {f.row}: {f.error}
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
                    <td className="p-4"><div className="max-w-xs"><p className="font-medium text-sm line-clamp-2">{titlesLabel(job.titles)}</p><p className="text-xs text-muted-foreground truncate">{job.company}</p></div></td>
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
                    <td className="p-4 text-center hidden sm:table-cell"><Badge variant={job.tier === "premium" ? "default" : job.tier === "featured" ? "secondary" : "outline"}>{job.packageCode}</Badge>{featuredEnded(job) && (  <Badge    variant="outline"    className="mt-1 block border-amber-500/40 bg-amber-500/10 text-[10px] font-semibold text-[#855b00]"    title={featuredEndDetail(job)}  >    Fitur berakhir  </Badge>)}</td>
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
                          // Anchor the fixed overlay menu to the clicked button in
                          // viewport coordinates (escapes table clipping); the
                          // effect above resolves up/down placement once mounted.
                          setMenuAnchor({
                            top: rect.top,
                            bottom: rect.bottom,
                            right: Math.max(8, window.innerWidth - rect.right),
                          });
                          setMenuStyle(null);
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
          (`.overflow-x-auto` clips in-cell absolute popups). Fixed overlay,
          anchored to the clicked button's viewport rect; it opens upward when
          there is not enough room below and is clamped to the viewport, so every
          option stays visible and clickable. Hidden until measured (the effect
          above) to avoid a one-frame jump. */}
      {activeJob && menuAnchor && (
        <div className="fixed inset-0 z-50" role="presentation">
          <div className="absolute inset-0" onClick={closeDropdown} aria-hidden="true" />
          <div
            ref={menuRef}
            className="absolute w-44 rounded-lg border border-border bg-background shadow-lg py-1"
            style={menuStyle ?? { visibility: "hidden", top: 0, right: 0 }}
            role="menu"
            aria-label="Job actions"
          >
            {activeJob.slug && activeJob.status === "PUBLISHED" && (
              <Link href={`/jobs/${activeJob.slug}`} target="_blank" rel="noopener noreferrer" className="flex items-center px-3 py-2 text-sm text-foreground hover:bg-secondary" onClick={closeDropdown}>
                <Eye className="h-4 w-4 mr-2" />
                View
              </Link>
            )}
            {activeJob.status === "DRAFT" && (
              <>
                <Link
                  href={`/admin/jobs/${activeJob.id}`}
                  className="flex items-center px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary"
                  onClick={closeDropdown}
                >
                  <ClipboardCheck className="h-4 w-4 mr-2" />
                  Review &amp; publish
                </Link>
                <button onClick={() => { void handlePublish(activeJob.id); closeDropdown(); }} className="flex w-full items-center px-3 py-2 text-sm text-foreground hover:bg-secondary">
                  <Rocket className="h-4 w-4 mr-2" />
                  Publish now
                </button>
              </>
            )}
            {/* EXPIRED jobs get a revival rather than a hidden no-op: the action
                restarts the window at now + 30 days and flips the status back to
                PUBLISHED so the listing re-enters the site. REMOVED rows are
                excluded - an archived record stays archived. */}
            {(activeJob.status === "PUBLISHED" || activeJob.status === "EXPIRED") && (
              <button onClick={() => { handleExtend(activeJob.id); closeDropdown(); }} className="flex w-full items-center px-3 py-2 text-sm text-foreground hover:bg-secondary">
                <ExternalLink className="h-4 w-4 mr-2" />
                {activeJob.status === "EXPIRED" ? "Revive for 30 Days" : "Extend 30 Days"}
              </button>
            )}
             <Link
               href={`/admin/jobs/${activeJob.id}`}
               className="flex items-center px-3 py-2 text-sm font-medium text-foreground hover:bg-secondary"
               onClick={closeDropdown}
             >
               <Pencil className="h-4 w-4 mr-2" />
               {activeJob.status === "DRAFT" ? "Edit & publish" : "Edit"}
             </Link>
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

      {/* Import preview modal — shows exactly what the workbook will create and
          what is wrong with each row BEFORE anything is written to the database. */}
      <Dialog
        open={preview !== null}
        onOpenChange={(open) => {
          if (!open && !importBusy) cancelPreview();
        }}
        className="max-w-3xl"
      >
        {preview && (
          <div className="space-y-4 text-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-heading text-lg font-bold text-foreground">Import preview</h2>
                <p className="text-xs text-muted-foreground">
                  {pendingFile?.name ? `${pendingFile.name} · ` : ""}
                  Nothing has been imported yet — review the rows, then continue or cancel.
                </p>
              </div>
              <DialogCloseButton onClose={cancelPreview} />
            </div>

            <div className="grid gap-2 sm:grid-cols-3">
              <div className="rounded-lg border border-border p-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Rows found</p>
                <p className="text-lg font-bold text-foreground">{preview.total}</p>
              </div>
              <div className="rounded-lg border border-green-200 bg-green-50 p-3">
                <p className="text-xs uppercase tracking-wide text-green-700">Ready to import</p>
                <p className="flex items-center gap-1 text-lg font-bold text-green-800">
                  <CheckCircle2 className="h-4 w-4" /> {preview.validCount}
                </p>
              </div>
              <div className={preview.invalidCount > 0 ? "rounded-lg border border-red-200 bg-red-50 p-3" : "rounded-lg border border-border p-3"}>
                <p className={`text-xs uppercase tracking-wide ${preview.invalidCount > 0 ? "text-red-700" : "text-muted-foreground"}`}>
                  Rows with problems
                </p>
                <p className={`flex items-center gap-1 text-lg font-bold ${preview.invalidCount > 0 ? "text-red-800" : "text-foreground"}`}>
                  <XCircle className="h-4 w-4" /> {preview.invalidCount}
                </p>
              </div>
            </div>

            {preview.missingHeaders.length > 0 && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">
                <p className="flex items-center gap-1.5 font-medium">
                  <AlertTriangle className="h-4 w-4" /> Missing required column{preview.missingHeaders.length === 1 ? "" : "s"}:{" "}
                  {preview.missingHeaders.join(", ")}
                </p>
                <p className="mt-1 text-xs">
                  Rows cannot be validated without these columns — download the Template (.xlsx), copy your data in, and
                  upload it again.
                </p>
              </div>
            )}

            <div className="max-h-[45vh] overflow-auto rounded-lg border border-border">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-secondary text-left">
                  <tr>
                    <th className="p-2 font-semibold">Row</th>
                    <th className="p-2 font-semibold">Title</th>
                    <th className="p-2 font-semibold">Company</th>
                    <th className="p-2 font-semibold">Location</th>
                    <th className="p-2 font-semibold">Package</th>
                    <th className="p-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {preview.rows.map((r) => (
                    <tr key={r.row} className={r.valid ? "" : "bg-red-50/60"}>
                      <td className="p-2 align-top text-muted-foreground">{r.row}</td>
                      <td className="p-2 align-top font-medium text-foreground">{r.title}</td>
                      <td className="p-2 align-top">{r.company}</td>
                      <td className="p-2 align-top">{r.location}</td>
                      <td className="p-2 align-top">{r.packageCode}</td>
                      <td className="p-2 align-top">
                        {r.valid ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 font-medium text-green-800">
                            <CheckCircle2 className="h-3 w-3" /> Ready
                          </span>
                        ) : (
                          <>
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 font-medium text-red-800">
                              <XCircle className="h-3 w-3" /> Problem
                            </span>
                            <ul className="mt-1 list-inside list-disc text-red-700">
                              {r.errors.map((e) => (
                                <li key={e}>{e}</li>
                              ))}
                            </ul>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-end">
              <p className="text-xs text-muted-foreground sm:mr-auto">
                {preview.invalidCount > 0
                  ? "Rows with problems are skipped. Cancel, fix the spreadsheet, and upload it again to include them."
                  : "Every row looks good — continue to create them as drafts."}
              </p>
              <Button type="button" variant="outline" onClick={cancelPreview} disabled={importBusy}>
                Cancel — fix the XLSX
              </Button>
              <Button type="button" variant="outline" onClick={pickAnotherFile} disabled={importBusy}>
                Upload another file
              </Button>
              <Button type="button" onClick={() => void confirmImport()} disabled={importBusy || preview.validCount === 0}>
                {importBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                {importBusy
                  ? "Importing…"
                  : `Continue — import ${preview.validCount} job${preview.validCount === 1 ? "" : "s"}`}
              </Button>
            </div>

            {previewError && <p className="text-sm font-medium text-destructive">{previewError}</p>}
          </div>
        )}
      </Dialog>
    </>
  );
}