"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { upsertCvProductAction } from "../actions";

/**
 * Admin pricing for the CV Maker product (spec §54 — pricing lives in the DB).
 *
 * The owner can set the price to **0**, or apply a **100% promo**, to give CV
 * downloads away for free: the app then computes a zero total and settles the
 * order internally, bypassing the payment gateway completely.
 */

export interface CvProductRow {
  id: string;
  code: string;
  priceIdr: number;
  tagline: string;
  features: string[];
  isActive: boolean;
  promoPriceIdr: number | null;
  promoPercent: number | null;
}

function formatIdr(amount: number): string {
  return "Rp" + amount.toLocaleString("id-ID");
}

function effectivePrice(p: CvProductRow): number {
  if (p.promoPriceIdr != null) return p.promoPriceIdr;
  if (p.promoPercent != null) return Math.round((p.priceIdr * (100 - p.promoPercent)) / 100);
  return p.priceIdr;
}

export default function CvProductCard({ products }: { products: CvProductRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const product = products[0];
  const finalPrice = product ? effectivePrice(product) : 0;
  const isFree = product ? finalPrice <= 0 : false;

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setBusy(true);
    setNotice(null);
    try {
      const result = await upsertCvProductAction(formData);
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

  return (
    <Card className="mt-6">
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-semibold text-foreground">CV Maker product</p>
            <p className="text-xs text-muted-foreground">
              One-time price for downloading a CV as PDF. Charged per CV.
            </p>
          </div>
          {product ? (
            <Badge
              className={
                isFree
                  ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                  : "bg-secondary text-secondary-foreground border-border"
              }
            >
              {isFree ? "FREE" : formatIdr(finalPrice)}
            </Badge>
          ) : null}
        </div>

        {!product ? (
          <p className="rounded-lg border border-dashed border-border px-3 py-4 text-xs text-muted-foreground">
            No CV product row yet. Run migration <code>018_cv_maker.sql</code> to seed <code>CV_EXPORT</code>.
          </p>
        ) : (
          <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={product.id} />
            <input type="hidden" name="code" value={product.code} />

            <div>
              <label htmlFor="cv-price" className="mb-1 block text-xs uppercase tracking-wide text-muted-foreground">
                Price (IDR)
              </label>
              <Input id="cv-price" name="priceIdr" type="number" min="0" defaultValue={product.priceIdr} />
              <p className="mt-1 text-[11px] text-muted-foreground">0 = free.</p>
            </div>
            <div>
              <label
                htmlFor="cv-promo-pct"
                className="mb-1 block text-xs uppercase tracking-wide text-muted-foreground"
              >
                Promo discount %
              </label>
              <Input
                id="cv-promo-pct"
                name="promoPercent"
                type="number"
                min="1"
                max="100"
                placeholder="e.g. 100 — leave empty for none"
                defaultValue={product.promoPercent != null ? product.promoPercent : ""}
              />
              <p className="mt-1 text-[11px] text-muted-foreground">100% = free.</p>
            </div>
            <div>
              <label
                htmlFor="cv-promo-price"
                className="mb-1 block text-xs uppercase tracking-wide text-muted-foreground"
              >
                Promo price (IDR, optional)
              </label>
              <Input
                id="cv-promo-price"
                name="promoPriceIdr"
                type="number"
                min="0"
                placeholder="e.g. 0 — leave empty for none"
                defaultValue={product.promoPriceIdr != null ? product.promoPriceIdr : ""}
              />
              <p className="mt-1 text-[11px] text-muted-foreground">Wins over the percentage when both are set.</p>
            </div>
            <div>
              <label htmlFor="cv-tagline" className="mb-1 block text-xs uppercase tracking-wide text-muted-foreground">
                Tagline
              </label>
              <Input id="cv-tagline" name="tagline" defaultValue={product.tagline} />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="cv-features"
                className="mb-1 block text-xs uppercase tracking-wide text-muted-foreground"
              >
                Features (one per line)
              </label>
              <textarea
                id="cv-features"
                name="features"
                rows={4}
                className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                defaultValue={product.features.join("\n")}
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" name="isActive" defaultChecked={product.isActive} className="h-4 w-4" />
              Active (offered on /cv)
            </label>

            <div className="flex items-center justify-end gap-2 sm:col-span-2">
              <Button type="submit" size="sm" disabled={busy || isPending}>
                <Save className="h-3.5 w-3.5" />
                Save CV price
              </Button>
            </div>
            <p className="rounded-lg border border-border bg-secondary/40 px-3 py-2 text-[11px] text-muted-foreground sm:col-span-2">
              A free CV (price <strong>0</strong> or a <strong>100%</strong> promo) is settled inside the
              application: the checkout total is 0, so Midtrans is never called and the order is marked paid
              immediately.
            </p>
          </form>
        )}

        {notice ? (
          <p className={`text-sm font-medium ${notice.type === "error" ? "text-destructive" : "text-emerald-700"}`}>
            {notice.message}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}