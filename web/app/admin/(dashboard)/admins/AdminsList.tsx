"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Users, Plus, Check, AlertCircle, KeyRound, UserMinus, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogCloseButton } from "@/components/ui/dialog";
import PageHeader from "@/components/layout/page-header";
import { createAdminAction, updateAdminRoleAction, toggleAdminActiveAction, type AdminUserResult } from "../actions";

interface AdminRow {
  id: string; email: string; fullName: string; role: string; isActive: boolean; createdAt: string;
}

interface AdminsListProps {
  admins: AdminRow[];
  currentAdminId: string;
}

const ROLES = ["SUPER_ADMIN", "ADMIN", "MODERATOR", "FINANCE"];

const ROLE_COLORS: Record<string, string> = {
  SUPER_ADMIN: "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950 dark:text-purple-300",
  ADMIN: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-950 dark:text-blue-300",
  MODERATOR: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300",
  FINANCE: "bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300",
};

function fmt(iso: string): string {
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

export default function AdminsList({ admins, currentAdminId }: AdminsListProps) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const runAction = async (action: () => Promise<AdminUserResult>) => {
    setBusy(true); setNotice(null);
    try {
      const result = await action();
      if (result.error) setNotice({ type: "error", message: result.error });
      else if (result.success) { setNotice({ type: "success", message: result.success }); setCreateOpen(false); startTransition(() => router.refresh()); }
    } catch (err) { setNotice({ type: "error", message: err instanceof Error ? err.message : "Action failed." }); }
    finally { setBusy(false); }
  };

  const handleCreate = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    runAction(() => createAdminAction({}, new FormData(e.currentTarget)));
  };
  const handleRole = (admin: AdminRow, role: string) => {
    const fd = new FormData(); fd.append("id", admin.id); fd.append("role", role);
    runAction(() => updateAdminRoleAction({}, fd));
  };
  const handleToggle = (admin: AdminRow) => {
    if (admin.id === currentAdminId) { setNotice({ type: "error", message: "You cannot deactivate your own account." }); return; }
    const next = !admin.isActive;
    if (!next && !confirm(`Deactivate ${admin.email}? They won't be able to sign in.`)) return;
    const fd = new FormData(); fd.append("id", admin.id); fd.append("active", String(next));
    runAction(() => toggleAdminActiveAction({}, fd));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Users"
        subtitle="Manage who can access the dashboard (spec §45) — SUPER_ADMIN only."
      >
        <Button onClick={() => setCreateOpen(true)} disabled={isPending}><Plus className="h-4 w-4" /> New Admin</Button>
      </PageHeader>

      {notice && (
        <div role="alert" className={`p-3 rounded-xl border flex items-center justify-between text-sm ${notice.type === "success" ? "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200" : "bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200"}`}>
          <span className="flex items-center gap-2">{notice.type === "success" ? <Check className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}{notice.message}</span>
          <button onClick={() => setNotice(null)} className="text-xs font-semibold underline">Dismiss</button>
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2"><Users className="h-4 w-4 text-primary" /> Admins</h2>
            <span className="text-xs text-muted-foreground">{admins.length} accounts</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Admin</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Created</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {admins.map((a) => (
                  <tr key={a.id} className="border-b border-border last:border-b-0 hover:bg-secondary/30">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{a.fullName || "—"}{a.id === currentAdminId && <Badge variant="secondary" className="ml-2 text-[10px]">you</Badge>}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{a.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      {a.id === currentAdminId ? (
                        <Badge variant="outline" className={ROLE_COLORS[a.role] ?? ""}>{a.role}</Badge>
                      ) : (
                        <select value={a.role} onChange={(e) => handleRole(a, e.target.value)} disabled={busy || isPending} className="text-xs border border-border rounded-lg px-2 py-1.5 bg-background text-foreground">
                          {ROLES.map((r) => (<option key={r} value={r}>{r}</option>))}
                        </select>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={a.isActive ? "default" : "secondary"}>{a.isActive ? "Active" : "Deactivated"}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{fmt(a.createdAt)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end">
                        <Button variant="ghost" size="sm" onClick={() => handleToggle(a)} disabled={busy || isPending || a.id === currentAdminId} title={a.isActive ? "Deactivate" : "Activate"} className={a.isActive ? "text-destructive hover:bg-destructive/10" : "text-emerald-600"}>
                          {a.isActive ? <UserMinusIcon /> : <UserCheckIcon />}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={(o) => !o && setCreateOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4 text-sm">
          <div className="flex items-start justify-between">
            <h2 className="font-heading text-lg font-bold text-foreground flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" /> New Admin</h2>
            <DialogCloseButton onClose={() => setCreateOpen(false)} />
          </div>
          <div><label htmlFor="a-name" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Full name *</label><Input id="a-name" name="fullName" required /></div>
          <div><label htmlFor="a-email" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Email *</label><Input id="a-email" name="email" type="email" required /></div>
          <div><label htmlFor="a-password" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Temporary password (min 8 chars) *</label><Input id="a-password" name="password" type="password" required minLength={8} /></div>
          <div>
            <label htmlFor="a-role" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Role</label>
            <select id="a-role" name="role" defaultValue="MODERATOR" className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background text-foreground">
              {ROLES.filter((r) => r !== "SUPER_ADMIN").map((r) => (<option key={r} value={r}>{r}</option>))}
            </select>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="ghost" size="sm" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" size="sm" disabled={busy || isPending}><Check className="h-3.5 w-3.5" /> Create Admin</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

function UserMinusIcon() { return <UserMinus className="h-4 w-4" />; }
function UserCheckIcon() { return <UserCheck className="h-4 w-4" />; }
