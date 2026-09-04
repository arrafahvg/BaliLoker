"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Building2, Search, Edit, Check, AlertCircle, ShieldBan, ShieldCheck,
  ChevronLeft, ChevronRight, Globe, AtSign, Mail, Phone, ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogCloseButton } from "@/components/ui/dialog";
import PageHeader from "@/components/layout/page-header";
import {
  updateCompanyAction,
  toggleCompanyBlacklistAction,
  type CompanyResult,
} from "../actions";

interface CompanyRow {
  id: string;
  name: string;
  logoUrl: string | null;
  website: string | null;
  instagram: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  isBlacklisted: boolean;
  createdAt: string;
}

interface CompaniesListProps {
  companies: CompanyRow[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  currentSearch: string;
  currentBlacklisted: boolean | null;
  blacklistCount: number;
}

export default function CompaniesList({
  companies, totalCount, currentPage, totalPages, currentSearch, currentBlacklisted, blacklistCount,
}: CompaniesListProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [editTarget, setEditTarget] = useState<CompanyRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const updateFilters = (patch: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(patch).forEach(([key, val]) => {
      if (val === null || val === "") params.delete(key);
      else params.set(key, val);
    });
    params.set("page", "1");
    startTransition(() => router.push(`/admin/companies?${params.toString()}`));
  };

  const runAction = async (action: () => Promise<CompanyResult>) => {
    setBusy(true);
    setNotice(null);
    try {
      const result = await action();
      if (result.error) setNotice({ type: "error", message: result.error });
      else if (result.success) {
        setNotice({ type: "success", message: result.success });
        setEditTarget(null);
        startTransition(() => router.refresh());
      }
    } catch (err) {
      setNotice({ type: "error", message: err instanceof Error ? err.message : "Action failed." });
    } finally {
      setBusy(false);
    }
  };

  const handleEditSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    runAction(() => updateCompanyAction({}, new FormData(e.currentTarget)));
  };

  const handleBlacklist = (company: CompanyRow) => {
    const next = !company.isBlacklisted;
    if (next && !confirm(`Blacklist "${company.name}"? Its jobs will be treated as untrusted.`)) return;
    const formData = new FormData();
    formData.append("id", company.id);
    formData.append("blacklist", String(next));
    runAction(() => toggleCompanyBlacklistAction({}, formData));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Companies"
        subtitle="Employer records (spec §31) with blacklist control (§56 duplicate detection keeps name+phone unique)."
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
            {notice.type === "success" ? <Check className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            {notice.message}
          </span>
          <button onClick={() => setNotice(null)} className="text-xs font-semibold underline">Dismiss</button>
        </div>
      )}

      <Card>
        <CardContent className="p-4">
          <form
            className="flex flex-col sm:flex-row gap-3 items-end"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              updateFilters({ q: String(fd.get("q") ?? "") || null });
            }}
          >
            <div className="flex-1 w-full">
              <label htmlFor="q" className="text-xs font-medium text-muted-foreground block mb-1">Search</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input id="q" name="q" defaultValue={currentSearch} placeholder="Company name, email, or phone…" className="pl-9" />
              </div>
            </div>
            <div className="w-full sm:w-48">
              <label htmlFor="blacklisted" className="text-xs font-medium text-muted-foreground block mb-1">Blacklist</label>
              <select
                id="blacklisted"
                value={currentBlacklisted === null ? "" : String(currentBlacklisted)}
                onChange={(e) => updateFilters({ blacklisted: e.target.value || null })}
                className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background text-foreground"
              >
                <option value="">All companies</option>
                <option value="false">Clean only</option>
                <option value="true">Blacklisted only</option>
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
              <Building2 className="h-4 w-4 text-primary" />
              Companies
            </h2>
            <span className="text-xs text-muted-foreground">{blacklistCount} blacklisted · {totalCount} total</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Company</th>
                  <th className="px-4 py-3 font-medium">Contact</th>
                  <th className="px-4 py-3 font-medium">Links</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {companies.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-muted-foreground">
                      <Building2 className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      No companies match. Companies are created automatically from job submissions.
                    </td>
                  </tr>
                ) : (
                  companies.map((c) => (
                    <tr key={c.id} className={`border-b border-border last:border-b-0 hover:bg-secondary/30 ${c.isBlacklisted ? "bg-red-50/40 dark:bg-red-950/10" : ""}`}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {c.logoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={c.logoUrl} alt={c.name} className="h-9 w-9 rounded object-cover border border-border" />
                          ) : (
                            <div className="h-9 w-9 rounded bg-secondary flex items-center justify-center">
                              <Building2 className="h-4 w-4 text-muted-foreground" />
                            </div>
                          )}
                          <span className="font-medium text-foreground">{c.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {c.contactEmail && <p className="text-xs text-foreground flex items-center gap-1"><Mail className="h-3 w-3 text-muted-foreground" />{c.contactEmail}</p>}
                        {c.contactPhone && <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5"><Phone className="h-3 w-3" />{c.contactPhone}</p>}
                        {!c.contactEmail && !c.contactPhone && <span className="text-xs text-muted-foreground">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {c.website && (
                            <a href={c.website} target="_blank" rel="noopener noreferrer" title={c.website} className="text-muted-foreground hover:text-foreground">
                              <Globe className="h-4 w-4" />
                            </a>
                          )}
                          {c.instagram && (
                            <a href={`https://instagram.com/${c.instagram.replace("@", "")}`} target="_blank" rel="noopener noreferrer" title={`@${c.instagram}`} className="text-muted-foreground hover:text-foreground">
                              <AtSign className="h-4 w-4" />
                            </a>
                          )}
                          {!c.website && !c.instagram && <span className="text-xs text-muted-foreground">—</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {c.isBlacklisted ? (
                          <Badge variant="outline" className="bg-red-100 text-red-800 border-red-200 dark:bg-red-950 dark:text-red-300">Blacklisted</Badge>
                        ) : (
                          <Badge variant="outline" className="bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300">Clean</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleBlacklist(c)}
                            disabled={busy || isPending}
                            title={c.isBlacklisted ? "Remove from blacklist" : "Blacklist company"}
                            className={c.isBlacklisted ? "text-emerald-600" : "text-destructive hover:bg-destructive/10"}
                          >
                            {c.isBlacklisted ? <ShieldCheck className="h-4 w-4" /> : <ShieldBan className="h-4 w-4" />}
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setEditTarget(c)} disabled={busy || isPending}>
                            <Edit className="h-4 w-4" />
                          </Button>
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

      {/* Edit Dialog */}
      <Dialog
        open={!!editTarget}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
      >
        {editTarget && (
          <form onSubmit={handleEditSubmit} className="space-y-4 text-sm">
            <div className="flex items-start justify-between">
              <h2 className="font-heading text-lg font-bold text-foreground">Edit Company: {editTarget.name}</h2>
              <DialogCloseButton onClose={() => setEditTarget(null)} />
            </div>
            <input type="hidden" name="id" value={editTarget.id} />
            <div>
              <label htmlFor="c-name" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Name *</label>
              <Input id="c-name" name="name" required defaultValue={editTarget.name} />
            </div>
            <div>
              <label htmlFor="c-logo" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Logo URL</label>
              <Input id="c-logo" name="logoUrl" type="url" defaultValue={editTarget.logoUrl ?? ""} />
            </div>
            <div>
              <label htmlFor="c-desc" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Description</label>
              <textarea
                id="c-desc"
                name="description"
                rows={3}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="c-website" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Website</label>
                <Input id="c-website" name="website" type="url" defaultValue={editTarget.website ?? ""} />
              </div>
              <div>
                <label htmlFor="c-ig" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Instagram</label>
                <Input id="c-ig" name="instagram" placeholder="@company" defaultValue={editTarget.instagram ?? ""} />
              </div>
              <div>
                <label htmlFor="c-email" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Contact email</label>
                <Input id="c-email" name="contactEmail" type="email" defaultValue={editTarget.contactEmail ?? ""} />
              </div>
              <div>
                <label htmlFor="c-phone" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Contact phone</label>
                <Input id="c-phone" name="contactPhone" defaultValue={editTarget.contactPhone ?? ""} />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="ghost" size="sm" onClick={() => setEditTarget(null)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={busy || isPending}>
                <Check className="h-3.5 w-3.5" /> Save Changes
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
