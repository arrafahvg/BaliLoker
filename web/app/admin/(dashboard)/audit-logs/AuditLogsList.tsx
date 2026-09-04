"use client";

import { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, ScrollText, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import PageHeader from "@/components/layout/page-header";

interface AuditLogItem {
  id: string;
  action: string;
  entity: string;
  entityId: string;
  previousValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  createdAt: string;
  adminName: string;
}

interface AuditLogsListProps {
  logs: AuditLogItem[];
  entities: string[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  currentAction: string;
  currentEntity: string;
  currentDays: number;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function actionTone(action: string): string {
  if (action.includes("DELETE")) return "bg-red-100 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-300";
  if (action.includes("CREATE")) return "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300";
  if (action.includes("UPDATE") || action.includes("RECONCILE")) return "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-300";
  return "bg-secondary text-secondary-foreground border-border";
}

export default function AuditLogsList({
  logs,
  entities,
  totalCount,
  currentPage,
  totalPages,
  currentAction,
  currentEntity,
  currentDays,
}: AuditLogsListProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const updateFilters = (patch: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(patch).forEach(([key, val]) => {
      if (val === null || val === "") params.delete(key);
      else params.set(key, val);
    });
    params.set("page", "1");
    startTransition(() => router.push(`/admin/audit-logs?${params.toString()}`));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Logs"
        subtitle="Immutable trail of every admin action (spec §46) — who did what, when, and what changed."
      />

      <Card>
        <CardContent className="p-4">
          <form
            className="flex flex-col sm:flex-row gap-3 items-end"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              updateFilters({
                action: String(fd.get("action") ?? "") || null,
                entity: String(fd.get("entity") ?? "") || null,
                days: String(fd.get("days") ?? "0"),
              });
            }}
          >
            <div className="flex-1 w-full">
              <label htmlFor="action" className="text-xs font-medium text-muted-foreground block mb-1">Action contains</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input id="action" name="action" defaultValue={currentAction} placeholder="e.g. APPROVE, RECONCILE, BANNER" className="pl-9" />
              </div>
            </div>
            <div className="w-full sm:w-48">
              <label htmlFor="entity" className="text-xs font-medium text-muted-foreground block mb-1">Entity</label>
              <select
                id="entity"
                name="entity"
                defaultValue={currentEntity}
                className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background text-foreground"
              >
                <option value="">All entities</option>
                {entities.map((entity) => (
                  <option key={entity} value={entity}>{entity}</option>
                ))}
              </select>
            </div>
            <div className="w-full sm:w-40">
              <label htmlFor="days" className="text-xs font-medium text-muted-foreground block mb-1">Period</label>
              <select id="days" name="days" defaultValue={String(currentDays)} className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background text-foreground">
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
                <option value="0">All time</option>
              </select>
            </div>
            <Button type="submit" disabled={isPending}>Filter</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Activity Trail
            </h2>
            <span className="text-xs text-muted-foreground">{totalCount} entries</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Time</th>
                  <th className="px-4 py-3 font-medium">Admin</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                  <th className="px-4 py-3 font-medium">Entity</th>
                  <th className="px-4 py-3 font-medium">Changes</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-muted-foreground">
                      <ScrollText className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      No audit entries match these filters.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="border-b border-border last:border-b-0 hover:bg-secondary/30 align-top">
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                      <td className="px-4 py-3 text-xs font-medium text-foreground whitespace-nowrap">{log.adminName}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={`font-mono text-[11px] ${actionTone(log.action)}`}>{log.action}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        <span className="font-medium text-foreground">{log.entity}</span>
                        {log.entityId !== "—" && <span className="block font-mono text-[11px] mt-0.5">{log.entityId.slice(0, 18)}{log.entityId.length > 18 ? "…" : ""}</span>}
                      </td>
                      <td className="px-4 py-3">
                        {log.previousValue || log.newValue ? (
                          <details className="text-xs">
                            <summary className="cursor-pointer text-primary hover:underline">View JSON</summary>
                            <div className="mt-2 grid gap-2">
                              {log.previousValue && (
                                <div>
                                  <p className="font-semibold text-muted-foreground mb-1">Previous</p>
                                  <pre className="max-h-40 overflow-auto rounded-lg border border-border bg-secondary/40 p-2 text-[11px]">{JSON.stringify(log.previousValue, null, 2)}</pre>
                                </div>
                              )}
                              {log.newValue && (
                                <div>
                                  <p className="font-semibold text-muted-foreground mb-1">New</p>
                                  <pre className="max-h-40 overflow-auto rounded-lg border border-border bg-secondary/40 p-2 text-[11px]">{JSON.stringify(log.newValue, null, 2)}</pre>
                                </div>
                              )}
                            </div>
                          </details>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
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
                <Button variant="outline" size="sm" disabled={currentPage <= 1 || isPending} onClick={() => updateFilters({ page: String(currentPage - 1) })}>
                  <ChevronLeft className="h-4 w-4" /> Prev
                </Button>
                <Button variant="outline" size="sm" disabled={currentPage >= totalPages || isPending} onClick={() => updateFilters({ page: String(currentPage + 1) })}>
                  Next <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
