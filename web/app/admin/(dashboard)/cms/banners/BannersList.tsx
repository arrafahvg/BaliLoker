"use client";

import { useState, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Megaphone, Plus, Edit, Trash2, ExternalLink, Check, AlertCircle, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogCloseButton } from "@/components/ui/dialog";
import PageHeader from "@/components/layout/page-header";
import {
  createBannerAction,
  updateBannerAction,
  deleteBannerAction,
  type BannerResult,
} from "../../actions";

interface BannerRow {
  id: string;
  title: string;
  imageUrl: string;
  linkUrl: string | null;
  placement: string;
  status: string;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
}

type ModalMode = { type: "create" } | { type: "edit"; banner: BannerRow } | null;

const PLACEMENTS = ["home_top", "home_middle", "home_bottom", "jobs_sidebar"];
const STATUSES = ["DRAFT", "ACTIVE", "PAUSED", "EXPIRED"];

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300",
  DRAFT: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300",
  PAUSED: "bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-900 dark:text-gray-300",
  EXPIRED: "bg-red-100 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-300",
};

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}
type BannerUploadState =
  | { phase: "idle" }
  | { phase: "uploading"; progress: number }
  | { phase: "done"; url: string }
  | { phase: "error"; message: string };

/** Banner image file upload with preview + size validation (spec §33/§53). */
function BannerImageUpload({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<BannerUploadState>(value ? { phase: "done", url: value } : { phase: "idle" });

  const startUpload = (file: File) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setState({ phase: "error", message: "Format tidak didukung. Gunakan JPG, PNG, atau WebP." });
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setState({ phase: "error", message: "Ukuran file maksimal 3 MB." });
      return;
    }

    setState({ phase: "uploading", progress: 0 });
    const body = new FormData();
    body.append("file", file);
    body.append("bucket", "banners");

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/upload");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) setState({ phase: "uploading", progress: Math.round((e.loaded / e.total) * 100) });
    };
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText) as { url?: string; error?: string };
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          onChange(data.url);
          setState({ phase: "done", url: data.url });
        } else {
          setState({ phase: "error", message: data.error ?? "Upload gagal." });
        }
      } catch {
        setState({ phase: "error", message: "Upload gagal." });
      }
    };
    xhr.onerror = () => setState({ phase: "error", message: "Koneksi gagal saat mengunggah." });
    xhr.send(body);
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="block w-full text-sm text-muted-foreground"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) startUpload(file);
        }}
      />

      {state.phase === "uploading" && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${state.progress}%` }} />
          </div>
          <span className="w-10 text-right font-medium">{state.progress}%</span>
        </div>
      )}

      {value ? (
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="Banner preview" className="h-16 w-full rounded-lg object-cover border border-border" />
          <button
            type="button"
            onClick={() => {
              onChange("");
              if (inputRef.current) inputRef.current.value = "";
              setState({ phase: "idle" });
            }}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border text-destructive hover:bg-destructive/10"
            aria-label="Remove banner image"
          >
            <XCircle className="h-4 w-4" />
          </button>
        </div>
      ) : state.phase === "uploading" ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-primary" />
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${state.progress}%` }} />
          </div>
          <span className="w-10 text-right font-medium">{state.progress}%</span>
        </div>
      ) : state.phase === "error" ? (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
          <XCircle className="h-4 w-4 shrink-0" />
          <span>{state.message}</span>
          <button type="button" onClick={() => setState({ phase: "idle" })} className="ml-auto text-xs font-semibold underline">Dismiss</button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Upload an image (JPG/PNG/WebP, max 3 MB) or paste an image URL. 1200×300 recommended.</p>
      )}

      {/* Manual image URL — alternative to the file upload, same live preview. */}
      <div className="flex items-center gap-2">
        <span className="shrink-0 text-xs text-muted-foreground">or paste URL:</span>
        <Input
          type="url"
          placeholder="https://… (image URL)"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setState({ phase: "idle" });
          }}
        />
      </div>
    </div>
  );
}

export default function BannersList({ banners }: { banners: BannerRow[] }) {
  const router = useRouter();
  const [modal, setModal] = useState<ModalMode>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  // Holds the banner image URL (from upload) submitted with the form.
  const [imageUrl, setImageUrl] = useState("");

  const openModal = (mode: ModalMode) => {
    setImageUrl(mode?.type === "edit" ? (mode.banner.imageUrl ?? "") : "");
    setModal(mode);
  };

  const runAction = async (action: () => Promise<BannerResult>) => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await action();
      if (result.error) setNotice({ type: "error", message: result.error });
      else if (result.success) {
        setNotice({ type: "success", message: result.success });
        startTransition(() => router.refresh());
      }
    } catch (err) {
      setNotice({ type: "error", message: err instanceof Error ? err.message : "Action failed." });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    runAction(() =>
      modal?.type === "edit"
        ? updateBannerAction({}, formData)
        : createBannerAction({}, formData)
    );
    setModal(null);
  };

  const handleDelete = (banner: BannerRow) => {
    if (!confirm(`Delete banner "${banner.title}"? This cannot be undone.`)) return;
    const formData = new FormData();
    formData.append("id", banner.id);
    runAction(() => deleteBannerAction({}, formData));
  };

  const activeCount = banners.filter((b) => b.status === "ACTIVE").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="CMS Banners"
        subtitle="Promotional banner slots across the public site (spec §33)."
      >
        <Button onClick={() => openModal({ type: "create" })} disabled={isPending}>
          <Plus className="h-4 w-4" /> New Banner
        </Button>
      </PageHeader>

      {notice && (
        <div
          role="alert"
          className={`p-3 rounded-xl border flex items-center justify-between text-sm ${
            notice.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200"
              : "bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200"
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.type === "success" ? <Check className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            {notice.message}
          </span>
          <button onClick={() => setNotice(null)} className="text-xs font-semibold underline">Dismiss</button>
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-primary" />
              Banners
            </h2>
            <span className="text-xs text-muted-foreground">{activeCount} active of {banners.length}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Banner</th>
                  <th className="px-4 py-3 font-medium">Placement</th>
                  <th className="px-4 py-3 font-medium">Schedule</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {banners.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-muted-foreground">
                      <Megaphone className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      No banners yet. Create your first promotional slot.
                    </td>
                  </tr>
                ) : (
                  banners.map((b) => (
                    <tr key={b.id} className="border-b border-border last:border-b-0 hover:bg-secondary/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={b.imageUrl} alt={b.title} className="h-10 w-20 rounded object-cover border border-border" />
                          <div className="min-w-0">
                            <p className="font-medium text-foreground truncate max-w-48">{b.title}</p>
                            {b.linkUrl && (
                              <a href={b.linkUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1 mt-0.5">
                                {b.linkUrl.slice(0, 32)}{b.linkUrl.length > 32 ? "…" : ""} <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3"><Badge variant="secondary" className="font-mono text-[11px]">{b.placement}</Badge></td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {formatDate(b.startsAt)} → {formatDate(b.endsAt)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={STATUS_COLORS[b.status] ?? ""}>{b.status}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="sm" onClick={() => openModal({ type: "edit", banner: b })} disabled={isPending || busy}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button type="button" variant="ghost" size="sm" onClick={() => handleDelete(b)} disabled={isPending || busy} className="text-destructive hover:bg-destructive/10">
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog
        open={!!modal}
        onOpenChange={(open) => {
          if (!open) setModal(null);
        }}
      >
        {modal && (
          <form onSubmit={handleSubmit} className="space-y-4 text-sm">
            <div className="flex items-start justify-between">
              <h2 className="font-heading text-lg font-bold text-foreground">
                {modal.type === "edit" ? `Edit Banner: ${modal.banner.title}` : "New Banner"}
              </h2>
              <DialogCloseButton onClose={() => setModal(null)} />
            </div>
            {modal.type === "edit" && <input type="hidden" name="id" value={modal.banner.id} />}
            <div>
              <label htmlFor="title" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Title *</label>
              <Input id="title" name="title" required defaultValue={modal.type === "edit" ? modal.banner.title : ""} />
            </div>
            <div>
              <label htmlFor="bannerImage" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Banner Image *</label>
              <input type="hidden" name="imageUrl" value={imageUrl} />
              <BannerImageUpload value={imageUrl} onChange={setImageUrl} />
            </div>
            <div>
              <label htmlFor="linkUrl" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Link URL</label>
              <Input id="linkUrl" name="linkUrl" type="url" placeholder="https://… (optional)" defaultValue={modal.type === "edit" ? (modal.banner.linkUrl ?? "") : ""} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="placement" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Placement</label>
                <select id="placement" name="placement" defaultValue={modal.type === "edit" ? modal.banner.placement : "home_top"} className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background text-foreground">
                  {PLACEMENTS.map((p) => (<option key={p} value={p}>{p}</option>))}
                </select>
              </div>
              <div>
                <label htmlFor="status" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Status</label>
                <select id="status" name="status" defaultValue={modal.type === "edit" ? modal.banner.status : "DRAFT"} className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background text-foreground">
                  {STATUSES.map((s) => (<option key={s} value={s}>{s}</option>))}
                </select>
              </div>
              <div>
                <label htmlFor="startsAt" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Starts at</label>
                <Input id="startsAt" name="startsAt" type="datetime-local" defaultValue={modal.type === "edit" ? toLocalInput(modal.banner.startsAt) : ""} />
              </div>
              <div>
                <label htmlFor="endsAt" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Ends at</label>
                <Input id="endsAt" name="endsAt" type="datetime-local" defaultValue={modal.type === "edit" ? toLocalInput(modal.banner.endsAt) : ""} />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={busy || isPending || !imageUrl}>
                <Check className="h-3.5 w-3.5" />
                {modal.type === "edit" ? "Save Changes" : "Create Banner"}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
