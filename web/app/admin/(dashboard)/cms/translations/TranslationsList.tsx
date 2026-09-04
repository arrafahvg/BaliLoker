"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Languages, Plus, Edit, Trash2, Check, AlertCircle, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogCloseButton } from "@/components/ui/dialog";
import PageHeader from "@/components/layout/page-header";
import {
  upsertTranslationAction,
  deleteTranslationAction,
  type TranslationResult,
} from "../../actions";

interface TranslationRow {
  id: string;
  namespace: string;
  key: string;
  valueId: string;
  valueEn: string;
}

interface TranslationsListProps {
  translations: TranslationRow[];
  namespaces: string[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  currentSearch: string;
  currentNs: string;
}

type ModalMode = { type: "create" } | { type: "edit"; row: TranslationRow } | null;

export default function TranslationsList({
  translations,
  namespaces,
  totalCount,
  currentPage,
  totalPages,
  currentSearch,
  currentNs,
}: TranslationsListProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [modal, setModal] = useState<ModalMode>(null);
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
    startTransition(() => router.push(`/admin/cms/translations?${params.toString()}`));
  };

  const runAction = async (action: () => Promise<TranslationResult>) => {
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
    runAction(() => upsertTranslationAction({}, formData));
    setModal(null);
  };

  const handleDelete = (row: TranslationRow) => {
    if (!confirm(`Delete translation "${row.namespace}.${row.key}"?`)) return;
    const formData = new FormData();
    formData.append("id", row.id);
    runAction(() => deleteTranslationAction({}, formData));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="CMS Translations"
        subtitle="Bilingual UI strings (spec §38) — Indonesian and English values per namespace.key."
      >
        <Button onClick={() => setModal({ type: "create" })} disabled={isPending}>
          <Plus className="h-4 w-4" /> New Translation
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
        <CardContent className="p-4">
          <form
            className="flex flex-col sm:flex-row gap-3 items-end"
            onSubmit={(e) => {
              e.preventDefault();
              const fd = new FormData(e.currentTarget);
              updateFilters({
                q: String(fd.get("q") ?? "") || null,
                ns: String(fd.get("ns") ?? "") || null,
              });
            }}
          >
            <div className="flex-1 w-full">
              <label htmlFor="q" className="text-xs font-medium text-muted-foreground block mb-1">Search</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input id="q" name="q" defaultValue={currentSearch} placeholder="Key or value text…" className="pl-9" />
              </div>
            </div>
            <div className="w-full sm:w-56">
              <label htmlFor="ns" className="text-xs font-medium text-muted-foreground block mb-1">Namespace</label>
              <select id="ns" name="ns" defaultValue={currentNs} className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background text-foreground">
                <option value="">All namespaces</option>
                {namespaces.map((ns) => (<option key={ns} value={ns}>{ns}</option>))}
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
              <Languages className="h-4 w-4 text-primary" />
              Strings
            </h2>
            <span className="text-xs text-muted-foreground">{totalCount} entries</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Key</th>
                  <th className="px-4 py-3 font-medium">Indonesian</th>
                  <th className="px-4 py-3 font-medium">English</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {translations.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-10 text-center text-muted-foreground">
                      <Languages className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      No translations match. Create one or adjust filters.
                    </td>
                  </tr>
                ) : (
                  translations.map((t) => (
                    <tr key={t.id} className="border-b border-border last:border-b-0 hover:bg-secondary/30">
                      <td className="px-4 py-3">
                        <Badge variant="secondary" className="font-mono text-[11px]">{t.namespace}</Badge>
                        <span className="block font-mono text-xs mt-1 text-foreground">{t.key}</span>
                      </td>
                      <td className="px-4 py-3 text-sm text-foreground max-w-xs"><span className="line-clamp-2">{t.valueId}</span></td>
                      <td className="px-4 py-3 text-sm text-muted-foreground max-w-xs"><span className="line-clamp-2">{t.valueEn}</span></td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="sm" onClick={() => setModal({ type: "edit", row: t })} disabled={busy || isPending}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button type="button" variant="ghost" size="sm" onClick={() => handleDelete(t)} disabled={busy || isPending} className="text-destructive hover:bg-destructive/10">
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
                {modal.type === "edit" ? `Edit: ${modal.row.namespace}.${modal.row.key}` : "New Translation"}
              </h2>
              <DialogCloseButton onClose={() => setModal(null)} />
            </div>
            {modal.type === "edit" && <input type="hidden" name="id" value={modal.row.id} />}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="namespace" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Namespace *</label>
                <Input id="namespace" name="namespace" required placeholder="common" defaultValue={modal.type === "edit" ? modal.row.namespace : ""} />
              </div>
              <div>
                <label htmlFor="key" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Key *</label>
                <Input id="key" name="key" required placeholder="hero.title" defaultValue={modal.type === "edit" ? modal.row.key : ""} />
              </div>
            </div>
            <div>
              <label htmlFor="valueId" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Indonesian (ID) *</label>
              <Input id="valueId" name="valueId" required defaultValue={modal.type === "edit" ? modal.row.valueId : ""} />
            </div>
            <div>
              <label htmlFor="valueEn" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">English (EN) *</label>
              <Input id="valueEn" name="valueEn" required defaultValue={modal.type === "edit" ? modal.row.valueEn : ""} />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={busy || isPending}>
                <Check className="h-3.5 w-3.5" />
                Save Translation
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
