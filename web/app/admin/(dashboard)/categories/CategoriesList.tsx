"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Tags, Plus, Edit, Trash2, Check, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogCloseButton } from "@/components/ui/dialog";
import PageHeader from "@/components/layout/page-header";
import {
  upsertCategoryAction,
  deleteCategoryAction,
  type CategoryResult,
} from "../actions";

interface CategoryRow {
  id: string;
  slug: string;
  name: string;
  nameEn: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
}

type ModalMode = { type: "create" } | { type: "edit"; cat: CategoryRow } | null;

export default function CategoriesList({ categories }: { categories: CategoryRow[] }) {
  const router = useRouter();
  const [modal, setModal] = useState<ModalMode>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const runAction = async (action: () => Promise<CategoryResult>) => {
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
    runAction(() => upsertCategoryAction({}, new FormData(e.currentTarget)));
    setModal(null);
  };

  const handleDelete = (cat: CategoryRow) => {
    if (!confirm(`Delete category "${cat.name}"? Public filters will stop showing it.`)) return;
    const formData = new FormData();
    formData.append("id", cat.id);
    runAction(() => deleteCategoryAction({}, formData));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Job Categories"
        subtitle="Category taxonomy (spec §20) powering public job filters."
      >
        <Button onClick={() => setModal({ type: "create" })} disabled={isPending}>
          <Plus className="h-4 w-4" /> New Category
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
              <Tags className="h-4 w-4 text-primary" />
              Categories
            </h2>
            <span className="text-xs text-muted-foreground">{categories.filter((c) => c.isActive).length} active of {categories.length}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Name (ID / EN)</th>
                  <th className="px-4 py-3 font-medium">Slug</th>
                  <th className="px-4 py-3 font-medium">Icon</th>
                  <th className="px-4 py-3 font-medium">Sort</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-10 text-center text-muted-foreground">
                      <Tags className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      No categories yet.
                    </td>
                  </tr>
                ) : (
                  categories.map((cat) => (
                    <tr key={cat.id} className="border-b border-border last:border-b-0 hover:bg-secondary/30">
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{cat.name}</p>
                        {cat.nameEn && <p className="text-xs text-muted-foreground mt-0.5">{cat.nameEn}</p>}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{cat.slug}</td>
                      <td className="px-4 py-3 font-mono text-xs">{cat.icon}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{cat.sortOrder}</td>
                      <td className="px-4 py-3">
                        <Badge variant={cat.isActive ? "default" : "secondary"}>{cat.isActive ? "Active" : "Hidden"}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="sm" onClick={() => setModal({ type: "edit", cat })} disabled={busy || isPending}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button type="button" variant="ghost" size="sm" onClick={() => handleDelete(cat)} disabled={busy || isPending} className="text-destructive hover:bg-destructive/10">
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
                {modal.type === "edit" ? `Edit Category: ${modal.cat.name}` : "New Category"}
              </h2>
              <DialogCloseButton onClose={() => setModal(null)} />
            </div>
            {modal.type === "edit" && <input type="hidden" name="id" value={modal.cat.id} />}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="name" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Name (Indonesian) *</label>
                <Input id="name" name="name" required defaultValue={modal.type === "edit" ? modal.cat.name : ""} />
              </div>
              <div>
                <label htmlFor="nameEn" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Name (English)</label>
                <Input id="nameEn" name="nameEn" defaultValue={modal.type === "edit" ? modal.cat.nameEn : ""} />
              </div>
              <div>
                <label htmlFor="slug" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Slug (auto if empty)</label>
                <Input id="slug" name="slug" defaultValue={modal.type === "edit" ? modal.cat.slug : ""} className="font-mono" />
              </div>
              <div>
                <label htmlFor="icon" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Icon (lucide name)</label>
                <Input id="icon" name="icon" placeholder="Briefcase" defaultValue={modal.type === "edit" ? modal.cat.icon : "Briefcase"} className="font-mono" />
              </div>
              <div>
                <label htmlFor="sortOrder" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Sort order</label>
                <Input id="sortOrder" name="sortOrder" type="number" defaultValue={modal.type === "edit" ? modal.cat.sortOrder : 0} />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" name="isActive" defaultChecked={modal.type === "edit" ? modal.cat.isActive : true} className="h-4 w-4" />
              Active (shown in public filters)
            </label>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={busy || isPending}>
                <Check className="h-3.5 w-3.5" />
                {modal.type === "edit" ? "Save Changes" : "Create Category"}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
