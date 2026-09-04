"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Bell, Check, AlertCircle, RotateCcw, ChevronLeft, ChevronRight, Mail, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/layout/page-header";
import { retryNotificationAction } from "../actions";

interface NotificationRow {
  id: string;
  channel: string;
  recipient: string;
  templateKey: string;
  status: string;
  error: string | null;
  sentAt: string | null;
  createdAt: string;
}

interface NotificationsListProps {
  notifications: NotificationRow[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  currentStatus: string;
  currentChannel: string;
  counts: { sent: number; queued: number; failed: number };
}

const STATUS_COLORS: Record<string, string> = {
  QUEUED: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300",
  SENT: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300",
  FAILED: "bg-red-100 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-300",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export default function NotificationsList({
  notifications, totalCount, currentPage, totalPages, currentStatus, currentChannel, counts,
}: NotificationsListProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const updateFilters = (patch: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(patch).forEach(([key, val]) => {
      if (val === null || val === "" || val === "ALL") params.delete(key);
      else params.set(key, val);
    });
    params.set("page", "1");
    startTransition(() => router.push(`/admin/notifications?${params.toString()}`));
  };

  const handleRetry = async (id: string) => {
    setBusy(id);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.append("id", id);
      const result = await retryNotificationAction({}, formData);
      if (result.error) setNotice({ type: "error", message: result.error });
      else if (result.success) {
        setNotice({ type: "success", message: result.success });
        startTransition(() => router.refresh());
      }
    } catch (err) {
      setNotice({ type: "error", message: err instanceof Error ? err.message : "Action failed." });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        subtitle="Outbound notification queue (spec §37) — review and retry failed sends."
      />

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
            {notice.type === "success" ? <Check className="h-4 w-4" /> : <AlertCircleIcon />}
            {notice.message}
          </span>
          <button onClick={() => setNotice(null)} className="text-xs font-semibold underline">Dismiss</button>
        </div>
      )}

      {/* Status tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-1 text-sm border-b border-border">
        {[
          { id: "ALL", label: "All", count: totalCount },
          { id: "QUEUED", label: "Queued", count: counts.queued },
          { id: "SENT", label: "Sent", count: counts.sent },
          { id: "FAILED", label: "Failed", count: counts.failed },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => updateFilters({ status: tab.id })}
            className={`px-3.5 py-2 rounded-lg font-medium whitespace-nowrap transition-colors flex items-center gap-2 ${
              currentStatus === tab.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground hover:bg-secondary/60"
            }`}
          >
            <span>{tab.label}</span>
            <span className={`text-xs px-1.5 py-0.5 rounded-full ${currentStatus === tab.id ? "bg-primary-foreground/20" : "bg-secondary"}`}>{tab.count}</span>
          </button>
        ))}
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2"><Bell className="h-4 w-4 text-primary" /> Queue</h2>
            <div className="flex items-center gap-2">
              <select
                value={currentChannel}
                onChange={(e) => updateFilters({ channel: e.target.value })}
                className="text-xs border border-border rounded-lg px-2 py-1.5 bg-background text-foreground"
                aria-label="Filter by channel"
              >
                <option value="ALL">All channels</option>
                <option value="email">Email</option>
                <option value="whatsapp">WhatsApp</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Recipient</th>
                  <th className="px-4 py-3 font-medium">Template</th>
                  <th className="px-4 py-3 font-medium">Channel</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {notifications.length === 0 ? (
                  <tr><td colSpan={6} className="p-10 text-center text-muted-foreground"><Bell className="h-8 w-8 mx-auto mb-2 opacity-40" />No notifications in this view.</td></tr>
                ) : (
                  notifications.map((n) => (
                    <tr key={n.id} className="border-b border-border last:border-b-0 hover:bg-secondary/30">
                      <td className="px-4 py-3 text-xs font-medium text-foreground">{n.recipient}</td>
                      <td className="px-4 py-3"><Badge variant="secondary" className="font-mono text-[11px]">{n.templateKey}</Badge>{n.error && <p className="text-[11px] text-red-600 mt-0.5">{n.error.slice(0, 40)}</p>}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 text-xs capitalize text-muted-foreground">
                          {n.channel === "whatsapp" ? <MessageSquare className="h-3.5 w-3.5" /> : <Mail className="h-3.5 w-3.5" />}
                          {n.channel}
                        </span>
                      </td>
                      <td className="px-4 py-3"><Badge variant="outline" className={STATUS_COLORS[n.status] ?? ""}>{n.status}</Badge></td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{formatDate(n.createdAt)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end">
                          {(n.status === "FAILED" || n.status === "QUEUED") && (
                            <Button variant="outline" size="sm" disabled={busy === n.id} onClick={() => handleRetry(n.id)} title="Re-queue for sending">
                              <RotateCcw className={`h-3.5 w-3.5 ${busy === n.id ? "animate-spin" : ""}`} /> Retry
                            </Button>
                          )}
                          {n.status === "SENT" && <span className="text-xs text-muted-foreground">Sent {formatDate(n.sentAt)}</span>}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border">
              <p className="text-xs text-muted-foreground">Page {currentPage} of {totalPages}</p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={currentPage <= 1 || isPending} onClick={() => updateFilters({ page: String(currentPage - 1) })}><ChevronLeft className="h-4 w-4" /> Prev</Button>
                <Button variant="outline" size="sm" disabled={currentPage >= totalPages || isPending} onClick={() => updateFilters({ page: String(currentPage + 1) })}>Next <ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function AlertCircleIcon() {
  return <AlertCircle className="h-4 w-4" />;
}
