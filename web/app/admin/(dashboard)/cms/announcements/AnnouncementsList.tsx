"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Megaphone, Plus, Edit, Trash2, Check, AlertCircle, ExternalLink, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogCloseButton } from "@/components/ui/dialog";
import PageHeader from "@/components/layout/page-header";
import AnnouncementMarquee from "@/components/home/announcement-marquee";
import RichTextEditor from "@/components/ui/rich-text-editor";
import {
  createAnnouncementAction,
  updateAnnouncementAction,
  deleteAnnouncementAction,
  type AnnouncementResult,
} from "../../actions";

interface AnnouncementRow {
  id: string;
  textId: string;
  textEn: string;
  linkUrl: string | null;
  isActive: boolean;
  speed: string;
  style: string;
  bgColor: string;
  textColor: string;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
}

type ModalMode = { type: "create" } | { type: "edit"; announcement: AnnouncementRow } | null;

const stripTags = (s: string) => s.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");

const SPEEDS = ["slow", "normal", "fast"];
const STYLES = ["default", "highlight", "urgent"];

const STYLE_LABEL: Record<string, string> = {
  default: "Neutral",
  highlight: "Highlight (accent)",
  urgent: "Urgent (red)",
};

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}
export default function AnnouncementsList({ announcements }: { announcements: AnnouncementRow[] }) {
  const router = useRouter();
  const [modal, setModal] = useState<ModalMode>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Live-preview draft, kept in sync with the form fields.
  const [draft, setDraft] = useState({ textId: "", textEn: "", speed: "normal", style: "default", bgColor: "", textColor: "", isActive: true });

  const openModal = (mode: ModalMode) => {
    setDraft({
      textId: mode?.type === "edit" ? mode.announcement.textId : "",
      textEn: mode?.type === "edit" ? mode.announcement.textEn : "",
      speed: mode?.type === "edit" ? (SPEEDS.includes(mode.announcement.speed) ? mode.announcement.speed : "normal") : "normal",
      style: mode?.type === "edit" ? (STYLES.includes(mode.announcement.style) ? mode.announcement.style : "default") : "default",
      bgColor: mode?.type === "edit" ? (mode.announcement.bgColor || "") : "",
      textColor: mode?.type === "edit" ? (mode.announcement.textColor || "") : "",
      isActive: mode?.type !== "edit" || mode.announcement.isActive,
    });
    setModal(mode);
  };

  const runAction = async (action: () => Promise<AnnouncementResult>) => {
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
        ? updateAnnouncementAction({}, formData)
        : createAnnouncementAction({}, formData)
    );
    setModal(null);
  };

  const handleToggleActive = (a: AnnouncementRow, next: boolean) => {
    const formData = new FormData();
    formData.append("id", a.id);
    formData.append("textId", a.textId);
    formData.append("textEn", a.textEn);
    formData.append("linkUrl", a.linkUrl ?? "");
    formData.append("speed", a.speed);
    formData.append("style", a.style);
    if (a.bgColor) formData.append("bgColor", a.bgColor);
    if (a.textColor) formData.append("textColor", a.textColor);
    formData.append("isActive", next ? "on" : "");
    if (a.startsAt) formData.append("startsAt", a.startsAt);
    if (a.endsAt) formData.append("endsAt", a.endsAt);
    runAction(() => updateAnnouncementAction({}, formData));
  };

  const handleDelete = (a: AnnouncementRow) => {
    if (!confirm(`Delete announcement "${stripTags(a.textId)}"? This cannot be undone.`)) return;
    const formData = new FormData();
    formData.append("id", a.id);
    runAction(() => deleteAnnouncementAction({}, formData));
  };

  const activeCount = announcements.filter((a) => a.isActive).length;
  const previewVisible = stripTags(draft.textId).trim().length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="CMS Announcements"
        subtitle="Running-text promos shown at the very top of the public site. Manage copy here with a live preview."
      >
        <Button onClick={() => openModal({ type: "create" })} disabled={isPending}>
          <Plus className="h-4 w-4" /> New Announcement
        </Button>
      </PageHeader>

      {notice && (
        <div
          role="alert"
          className={`p-3 rounded-xl border flex items-center justify-between text-sm ${notice.type === "success"
            ? "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200"
            : "bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200"}`}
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
              Announcements
            </h2>
            <span className="text-xs text-muted-foreground">{activeCount} active of {announcements.length}</span>
          </div>
<div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Text</th>
                  <th className="px-4 py-3 font-medium">Style</th>
                  <th className="px-4 py-3 font-medium">Schedule</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {announcements.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-muted-foreground">
                      <Megaphone className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      No announcements yet. Add your first running-text promo.
                    </td>
                  </tr>
                ) : (
                  announcements.map((a) => (
                    <tr key={a.id} className="border-b border-border last:border-b-0 hover:bg-secondary/30">
                      <td className="px-4 py-3">
                        <div className="min-w-0">
                          <p className="font-medium text-foreground truncate max-w-64">{stripTags(a.textId)}</p>
                          {a.textEn && (
                            <p className="text-xs text-muted-foreground truncate max-w-64">EN: {stripTags(a.textEn)}</p>
                          )}
                          {a.linkUrl && (
                            <a href={a.linkUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1 mt-0.5">
                              {a.linkUrl.slice(0, 32)}{a.linkUrl.length > 32 ? "…" : ""} <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary" className="font-mono text-[11px]">{STYLE_LABEL[a.style] ?? a.style} · {a.speed}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {a.startsAt || a.endsAt
                          ? `${a.startsAt ? formatDateTime(a.startsAt) : "—"} → ${a.endsAt ? formatDateTime(a.endsAt) : "—"}`
                          : "Always"}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={a.isActive
                          ? "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-gray-100 text-gray-700 border-gray-200 dark:bg-gray-900 dark:text-gray-300"}
                        >
                          {a.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(a, !a.isActive)}
                            disabled={isPending || busy}
                            title={a.isActive ? "Deactivate" : "Activate"}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border hover:bg-secondary"
                            aria-label={a.isActive ? "Deactivate announcement" : "Activate announcement"}
                          >
                            <EyeOff className="h-4 w-4" />
                          </button>
                          <Button variant="ghost" size="sm" onClick={() => openModal({ type: "edit", announcement: a })} disabled={isPending || busy}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button type="button" variant="ghost" size="sm" onClick={() => handleDelete(a)} disabled={isPending || busy} className="text-destructive hover:bg-destructive/10">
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
{/* Create / Edit Dialog with live preview */}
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
                {modal.type === "edit" ? "Edit Announcement" : "New Announcement"}
              </h2>
              <DialogCloseButton onClose={() => setModal(null)} />
            </div>
            {modal.type === "edit" && <input type="hidden" name="id" value={modal.announcement.id} />}

            <div>
              <label htmlFor="textId" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Text (Indonesian) * (formatting supported)</label>
              <RichTextEditor id="textId" value={draft.textId} onChange={(html) => setDraft((d) => ({ ...d, textId: html }))} placeholder="e.g. Pasang lowongan gratis mulai Rp5.000!" inlineOnly minHeight={52} />
              <input type="hidden" name="textId" value={draft.textId} />
            </div>
            <div>
              <label htmlFor="textEn" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Text (English) (formatting supported)</label>
              <RichTextEditor id="textEn" value={draft.textEn} onChange={(html) => setDraft((d) => ({ ...d, textEn: html }))} placeholder="e.g. Post a job from Rp5,000!" inlineOnly minHeight={52} />
              <input type="hidden" name="textEn" value={draft.textEn} />
            </div>
            <div>
              <label htmlFor="linkUrl" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Link URL</label>
              <Input id="linkUrl" name="linkUrl" type="url" placeholder="https://… (optional)" defaultValue={modal.type === "edit" ? (modal.announcement.linkUrl ?? "") : ""} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="speed" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Scroll speed</label>
                <select
                  id="speed"
                  name="speed"
                  value={draft.speed}
                  onChange={(e) => setDraft((d) => ({ ...d, speed: e.target.value }))}
                  className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background text-foreground"
                >
                  {SPEEDS.map((s) => (<option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>))}
                </select>
              </div>
              <div>
                <label htmlFor="style" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Style</label>
                <select
                  id="style"
                  name="style"
                  value={draft.style}
                  onChange={(e) => setDraft((d) => ({ ...d, style: e.target.value }))}
                  className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background text-foreground"
                >
                  {STYLES.map((s) => (<option key={s} value={s}>{STYLE_LABEL[s]}</option>))}
                </select>
              </div>
              <div>
                <label htmlFor="bgColor" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Background color (custom)</label>
                <div className="flex items-center gap-2">
                  <input
                    id="bgColor"
                    name="bgColor"
                    type="color"
                    value={draft.bgColor || "#0f172a"}
                    onChange={(e) => setDraft((d) => ({ ...d, bgColor: e.target.value }))}
                    className="h-9 w-12 shrink-0 cursor-pointer rounded-lg border border-border bg-background p-1"
                    aria-label="Custom background color"
                  />
                  <Input value={draft.bgColor} onChange={(e) => setDraft((d) => ({ ...d, bgColor: e.target.value }))} placeholder="#0f172a (blank = style preset)" />
                </div>
              </div>
              <div>
                <label htmlFor="textColor" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Text color (custom)</label>
                <div className="flex items-center gap-2">
                  <input
                    id="textColor"
                    name="textColor"
                    type="color"
                    value={draft.textColor || "#ffffff"}
                    onChange={(e) => setDraft((d) => ({ ...d, textColor: e.target.value }))}
                    className="h-9 w-12 shrink-0 cursor-pointer rounded-lg border border-border bg-background p-1"
                    aria-label="Custom text color"
                  />
                  <Input value={draft.textColor} onChange={(e) => setDraft((d) => ({ ...d, textColor: e.target.value }))} placeholder="#ffffff (blank = inherit)" />
                </div>
              </div>

              <div>
                <label htmlFor="startsAt" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Starts at</label>
                <Input id="startsAt" name="startsAt" type="datetime-local" defaultValue={modal.type === "edit" ? toLocalInput(modal.announcement.startsAt) : ""} />
              </div>
              <div>
                <label htmlFor="endsAt" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Ends at</label>
                <Input id="endsAt" name="endsAt" type="datetime-local" defaultValue={modal.type === "edit" ? toLocalInput(modal.announcement.endsAt) : ""} />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                id="isActive"
                name="isActive"
                type="checkbox"
                checked={draft.isActive}
                onChange={(e) => setDraft((d) => ({ ...d, isActive: e.target.checked }))}
                className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-ring"
              />
              <label htmlFor="isActive" className="text-xs text-muted-foreground">Active (show on the public site)</label>
            </div>

            {/* Live preview */}
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Live preview (top of site)</p>
              <div className="overflow-hidden rounded-lg border border-border">
                {previewVisible ? (
                  <AnnouncementMarquee
                    items={[{
                      id: "preview",
                      text: draft.textId,
                      linkUrl: null,
                      speed: draft.speed as "slow" | "normal" | "fast",
                      style: draft.style as "default" | "highlight" | "urgent",
                      bgColor: draft.bgColor || null,
                      textColor: draft.textColor || null,
                    }]}
                  />
                ) : (
                  <div className="px-4 py-3 text-xs text-muted-foreground">Start typing above to see the running text preview.</div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={busy || isPending}>
                <Check className="h-3.5 w-3.5" />
                {modal.type === "edit" ? "Save Changes" : "Create Announcement"}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}