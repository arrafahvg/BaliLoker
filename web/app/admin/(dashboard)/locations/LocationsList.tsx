"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Plus, Edit, Trash2, Check, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogCloseButton } from "@/components/ui/dialog";
import PageHeader from "@/components/layout/page-header";
import {
  upsertLocationAction,
  deleteLocationAction,
  type LocationResult,
} from "../actions";

interface LocationRow {
  id: string;
  slug: string;
  name: string;
  nameEn: string;
  areas: string[];
  sortOrder: number;
  isActive: boolean;
}

type ModalMode = { type: "create" } | { type: "edit"; loc: LocationRow } | null;

export default function LocationsList({ locations }: { locations: LocationRow[] }) {
  const router = useRouter();
  const [modal, setModal] = useState<ModalMode>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const runAction = async (action: () => Promise<LocationResult>) => {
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
    runAction(() => upsertLocationAction({}, new FormData(e.currentTarget)));
    setModal(null);
  };

  const handleDelete = (loc: LocationRow) => {
    if (!confirm(`Delete location "${loc.name}"?`)) return;
    const formData = new FormData();
    formData.append("id", loc.id);
    runAction(() => deleteLocationAction({}, formData));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Job Locations"
        subtitle="Bali regencies and sub-areas (spec §19) powering the location filter."
      >
        <Button onClick={() => setModal({ type: "create" })} disabled={isPending}>
          <Plus className="h-4 w-4" /> New Location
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
              <MapPin className="h-4 w-4 text-primary" />
              Regencies
            </h2>
            <span className="text-xs text-muted-foreground">{locations.filter((l) => l.isActive).length} active of {locations.length}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Regency (ID / EN)</th>
                  <th className="px-4 py-3 font-medium">Slug</th>
                  <th className="px-4 py-3 font-medium">Areas</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {locations.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-muted-foreground">
                      <MapPin className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      No locations yet.
                    </td>
                  </tr>
                ) : (
                  locations.map((loc) => (
                    <tr key={loc.id} className="border-b border-border last:border-b-0 hover:bg-secondary/30">
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{loc.name}</p>
                        {loc.nameEn && <p className="text-xs text-muted-foreground mt-0.5">{loc.nameEn}</p>}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{loc.slug}</td>
                      <td className="px-4 py-3">
                        {loc.areas.length === 0 ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : (
                          <div className="flex flex-wrap gap-1 max-w-64">
                            {loc.areas.slice(0, 4).map((area) => (
                              <Badge key={area} variant="secondary" className="text-[10px]">{area}</Badge>
                            ))}
                            {loc.areas.length > 4 && (
                              <span className="text-[10px] text-muted-foreground self-center">+{loc.areas.length - 4}</span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={loc.isActive ? "default" : "secondary"}>{loc.isActive ? "Active" : "Hidden"}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="sm" onClick={() => setModal({ type: "edit", loc })} disabled={busy || isPending}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button type="button" variant="ghost" size="sm" onClick={() => handleDelete(loc)} disabled={busy || isPending} className="text-destructive hover:bg-destructive/10">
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
                {modal.type === "edit" ? `Edit Location: ${modal.loc.name}` : "New Location"}
              </h2>
              <DialogCloseButton onClose={() => setModal(null)} />
            </div>
            {modal.type === "edit" && <input type="hidden" name="id" value={modal.loc.id} />}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="name" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Regency (Indonesian) *</label>
                <Input id="name" name="name" required placeholder="Badung" defaultValue={modal.type === "edit" ? modal.loc.name : ""} />
              </div>
              <div>
                <label htmlFor="nameEn" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Regency (English)</label>
                <Input id="nameEn" name="nameEn" defaultValue={modal.type === "edit" ? modal.loc.nameEn : ""} />
              </div>
              <div>
                <label htmlFor="slug" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Slug (auto if empty)</label>
                <Input id="slug" name="slug" defaultValue={modal.type === "edit" ? modal.loc.slug : ""} className="font-mono" />
              </div>
              <div>
                <label htmlFor="sortOrder" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Sort order</label>
                <Input id="sortOrder" name="sortOrder" type="number" defaultValue={modal.type === "edit" ? modal.loc.sortOrder : 0} />
              </div>
            </div>
            <div>
              <label htmlFor="areas" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Sub-areas (one per line)</label>
              <textarea
                id="areas"
                name="areas"
                rows={4}
                placeholder={"Kuta\nSeminyak\nCanggu"}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                defaultValue={modal.type === "edit" ? modal.loc.areas.join("\n") : ""}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" name="isActive" defaultChecked={modal.type === "edit" ? modal.loc.isActive : true} className="h-4 w-4" />
              Active (shown in public filters)
            </label>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={busy || isPending}>
                <Check className="h-3.5 w-3.5" />
                {modal.type === "edit" ? "Save Changes" : "Create Location"}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
