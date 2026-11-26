"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Package, Plus, Edit, Trash2, Check, AlertCircle, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogCloseButton } from "@/components/ui/dialog";
import PageHeader from "@/components/layout/page-header";
import {
  upsertPackageAction,
  deletePackageAction,
  type PackageResult,
} from "../actions";

interface PackageRow {
  id: string;
  code: string;
  priceIdr: number;
  durationDays: number;
  featuredDays: number;
  tier: string;
  tagline: string;
  features: string[];
  isActive: boolean;
  sortOrder: number;
  promoPriceIdr: number | null;
  promoPercent: number | null;
}

type ModalMode = { type: "create" } | { type: "edit"; pkg: PackageRow } | null;

const TIERS = ["web_only", "normal", "featured", "premium"];

const TIER_COLORS: Record<string, string> = {
  premium: "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950 dark:text-purple-300",
  featured: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300",
  normal: "bg-secondary text-secondary-foreground border-border",
  web_only: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900 dark:text-slate-300",
};

function formatIdr(amount: number): string {
  return "Rp" + amount.toLocaleString("id-ID");
}

/** Promo-aware effective price: explicit promo price wins, else derive from %.
 * Mirrors web/lib/package-promo.ts (server) for the admin read-only display. */
function effectivePrice(pkg: PackageRow): number {
  if (pkg.promoPriceIdr != null) return pkg.promoPriceIdr;
  if (pkg.promoPercent != null) return Math.round((pkg.priceIdr * (100 - pkg.promoPercent)) / 100);
  return pkg.priceIdr;
}

function promoPercentOf(pkg: PackageRow): number {
  if (pkg.promoPercent != null) return pkg.promoPercent;
  if (pkg.promoPriceIdr != null) return Math.round((1 - pkg.promoPriceIdr / pkg.priceIdr) * 100);
  return 0;
}


export default function PackagesList({ packages }: { packages: PackageRow[] }) {
  const router = useRouter();
  const [modal, setModal] = useState<ModalMode>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const runAction = async (action: () => Promise<PackageResult>) => {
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
    runAction(() => upsertPackageAction({}, formData));
    setModal(null);
  };

  const handleDelete = (pkg: PackageRow) => {
    if (!confirm(`Delete package "${pkg.code}"? Employers can no longer select it.`)) return;
    const formData = new FormData();
    formData.append("id", pkg.id);
    runAction(() => deletePackageAction({}, formData));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Job Packages"
        subtitle="Posting tiers and pricing (spec §3, §55) — drives the employer payment flow."
      >
        <Button onClick={() => setModal({ type: "create" })} disabled={isPending}>
          <Plus className="h-4 w-4" /> New Package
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
              <Package className="h-4 w-4 text-primary" />
              Packages
            </h2>
            <span className="text-xs text-muted-foreground">{packages.filter((p) => p.isActive).length} active of {packages.length}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-secondary/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Package</th>
                  <th className="px-4 py-3 font-medium">Price</th>
                  <th className="px-4 py-3 font-medium">Duration</th>
                  <th className="px-4 py-3 font-medium">Tier</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Sort</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {packages.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-10 text-center text-muted-foreground">
                      <Package className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      No packages defined yet. Create the first posting tier.
                    </td>
                  </tr>
                ) : (
                  packages.map((pkg) => (
                    <tr key={pkg.id} className="border-b border-border last:border-b-0 hover:bg-secondary/30">
                      <td className="px-4 py-3">
                        <p className="font-mono text-sm font-bold text-foreground">{pkg.code}</p>
                        {pkg.tagline && <p className="text-xs text-muted-foreground mt-0.5 max-w-56 truncate">{pkg.tagline}</p>}
                        {pkg.features.length > 0 && (
                          <details className="mt-1">
                            <summary className="cursor-pointer text-[11px] text-primary hover:underline">{pkg.features.length} features</summary>
                            <ul className="mt-1 list-disc list-inside text-[11px] text-muted-foreground">
                              {pkg.features.map((f, i) => (<li key={i}>{f}</li>))}
                            </ul>
                          </details>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {pkg.promoPriceIdr != null || pkg.promoPercent != null ? (
                          <>
                            <p className="font-bold text-emerald-600 dark:text-emerald-400">
                              {formatIdr(effectivePrice(pkg))}{" "}
                              <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                -{promoPercentOf(pkg)}%
                              </span>
                            </p>
                            <p className="text-xs text-muted-foreground line-through">{formatIdr(pkg.priceIdr)}</p>
                          </>
                        ) : (
                          <span className="font-bold text-foreground">{formatIdr(pkg.priceIdr)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {pkg.durationDays} days
                        {pkg.featuredDays > 0 && <span className="flex items-center gap-1 mt-0.5 text-amber-600"><Star className="h-3 w-3" /> {pkg.featuredDays} featured</span>}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={`capitalize ${TIER_COLORS[pkg.tier] ?? ""}`}>{pkg.tier}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={pkg.isActive ? "default" : "secondary"}>{pkg.isActive ? "Active" : "Inactive"}</Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{pkg.sortOrder}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="ghost" size="sm" onClick={() => setModal({ type: "edit", pkg })} disabled={busy || isPending}>
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button type="button" variant="ghost" size="sm" onClick={() => handleDelete(pkg)} disabled={busy || isPending} className="text-destructive hover:bg-destructive/10">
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
                {modal.type === "edit" ? `Edit Package: ${modal.pkg.code}` : "New Package"}
              </h2>
              <DialogCloseButton onClose={() => setModal(null)} />
            </div>
            {modal.type === "edit" && <input type="hidden" name="id" value={modal.pkg.id} />}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="code" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Code * (e.g. BASIC)</label>
                <Input id="code" name="code" required defaultValue={modal.type === "edit" ? modal.pkg.code : ""} className="font-mono uppercase" />
              </div>
              <div>
                <label htmlFor="tier" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Tier</label>
                <select id="tier" name="tier" defaultValue={modal.type === "edit" ? modal.pkg.tier : "normal"} className="w-full text-sm border border-border rounded-lg px-3 py-2 bg-background text-foreground">
                  {TIERS.map((t) => (<option key={t} value={t}>{t}</option>))}
                </select>
              </div>
              <div>
                <label htmlFor="priceIdr" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Price (IDR) *</label>
                <Input id="priceIdr" name="priceIdr" required type="number" min="0" defaultValue={modal.type === "edit" ? modal.pkg.priceIdr : ""} />
              </div>
              <div>
                <label htmlFor="durationDays" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Duration (days) *</label>
                <Input id="durationDays" name="durationDays" required type="number" min="1" defaultValue={modal.type === "edit" ? modal.pkg.durationDays : ""} />
              </div>
              <div className="col-span-2">
                <label htmlFor="promoPriceIdr" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">
                  Promo price (IDR, optional)
                </label>
                <Input id="promoPriceIdr" name="promoPriceIdr" type="number" min="0" placeholder="e.g. 4000 — leave empty for none" defaultValue={modal.type === "edit" && modal.pkg.promoPriceIdr != null ? modal.pkg.promoPriceIdr : ""} />
                <p className="mt-1 text-[11px] text-muted-foreground">Exact discounted price, must be less than the regular price.</p>
              </div>
              <div className="col-span-2">
                <label htmlFor="promoPercent" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">
                  Promo discount % (optional)
                </label>
                <Input id="promoPercent" name="promoPercent" type="number" min="1" max="100" placeholder="e.g. 20 — leave empty for none" defaultValue={modal.type === "edit" && modal.pkg.promoPercent != null ? modal.pkg.promoPercent : ""} />
                <p className="mt-1 text-[11px] text-muted-foreground">Discount 1-100% (100 = free — the employer then pays nothing and no payment gateway is used). If both are set, the promo price wins.</p>
              </div>
              <div className="col-span-2 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-[11px] text-muted-foreground">
                Set the price to <strong>0</strong> (or a 100% promo) to make this package free. Free checkouts are settled internally — Midtrans is never called.
              </div>
              <div>
                <label htmlFor="featuredDays" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Featured days</label>
                <Input id="featuredDays" name="featuredDays" type="number" min="0" defaultValue={modal.type === "edit" ? modal.pkg.featuredDays : 0} />
              </div>
              <div>
                <label htmlFor="sortOrder" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Sort order</label>
                <Input id="sortOrder" name="sortOrder" type="number" defaultValue={modal.type === "edit" ? modal.pkg.sortOrder : 0} />
              </div>
            </div>
            <div>
              <label htmlFor="tagline" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Tagline</label>
              <Input id="tagline" name="tagline" placeholder="Short marketing line shown to employers" defaultValue={modal.type === "edit" ? modal.pkg.tagline : ""} />
            </div>
            <div>
              <label htmlFor="features" className="text-xs uppercase tracking-wide text-muted-foreground block mb-1">Features (one per line)</label>
              <textarea
                id="features"
                name="features"
                rows={4}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                defaultValue={modal.type === "edit" ? modal.pkg.features.join("\n") : ""}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" name="isActive" defaultChecked={modal.type === "edit" ? modal.pkg.isActive : true} className="h-4 w-4" />
              Active (selectable by employers)
            </label>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="ghost" size="sm" onClick={() => setModal(null)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={busy || isPending}>
                <Check className="h-3.5 w-3.5" />
                {modal.type === "edit" ? "Save Changes" : "Create Package"}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
