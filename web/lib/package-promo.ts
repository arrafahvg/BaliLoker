/**
 * Package promo pricing (migration 013 — owner request 2026-09-10).
 *
 * A package may carry an optional discount configured in /admin/packages via
 * ONE of two columns on `job_packages`:
 *   - promo_price_idr : the exact discounted price (must be < price_idr)
 *   - promo_percent   : a discount percentage 1-99
 *
 * If both are filled the explicit promo price wins (it is the exact amount to
 * charge). The discount percent shown on badges is then derived. All amounts
 * are integers (IDR has no minor unit in this app).
 */
export interface ResolvedPackagePricing {
  /** The regular (list) price — struck through when a promo is active. */
  basePrice: number;
  /** What the employer actually pays — highlighted on cards. */
  finalPrice: number;
  /** Discount percent shown on the badge (null when no promo). */
  discountPercent: number | null;
  /** Savings in IDR (0 when no promo). */
  savingsIdr: number;
  hasPromo: boolean;
}

export function resolvePackagePricing(
  priceIdr: number,
  promoPriceIdr?: number | null,
  promoPercent?: number | null
): ResolvedPackagePricing {
  const base = Math.max(0, Math.round(priceIdr ?? 0));

  // Explicit discounted price takes precedence when valid.
  if (promoPriceIdr != null && Number.isFinite(promoPriceIdr)) {
    const promo = Math.round(promoPriceIdr);
    if (promo >= 0 && promo < base) {
      return {
        basePrice: base,
        finalPrice: promo,
        discountPercent: Math.round((1 - promo / base) * 100),
        savingsIdr: base - promo,
        hasPromo: true,
      };
    }
  }

  // Otherwise derive the price from the discount percentage.
  if (promoPercent != null && Number.isFinite(promoPercent)) {
    const pct = Math.round(promoPercent);
    if (pct > 0 && pct <= 100) {
      const final = Math.round((base * (100 - pct)) / 100);
      return {
        basePrice: base,
        finalPrice: final,
        discountPercent: pct,
        savingsIdr: base - final,
        hasPromo: true,
      };
    }
  }

  return { basePrice: base, finalPrice: base, discountPercent: null, savingsIdr: 0, hasPromo: false };
}
