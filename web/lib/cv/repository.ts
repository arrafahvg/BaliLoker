import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { CvDocument, CvProduct } from "@/types/database";
import type { CvData } from "@/lib/cv/resume";
import { resolvePackagePricing } from "@/lib/package-promo";

/**
 * Server-side data access for the CV Maker (spec §4).
 *
 * Access model: the private token IS the credential — the same pattern as
 * `jobs.management_token` / `/manage/job/[token]`. There is no listing endpoint
 * and no job-seeker account, so every read/write here goes through the
 * service-role client and is keyed by an unguessable token.
 */

export const CV_PRODUCT_CODE = "CV_EXPORT";

/** Tokens are 24 random bytes hex-encoded (48 chars). Validate before querying. */
export function isValidCvToken(token: string): boolean {
  return /^[0-9a-f]{32,64}$/i.test(token);
}

export interface CvDocumentView {
  token: string;
  status: CvDocument["status"];
  contactEmail: string | null;
  updatedAt: string;
  createdAt: string;
  purchased: boolean;
}

export async function createCvDocument(data: CvData): Promise<{ token: string } | null> {
  const { data: row, error } = await supabaseAdmin
    .from("cv_documents")
    .insert({
      data,
      template_code: data.template,
      lang: data.lang,
      accent_color: data.accent,
    })
    .select("private_token")
    .single();
  if (error || !row) return null;
  return { token: String(row.private_token) };
}

export async function getCvDocumentByToken(token: string) {
  if (!isValidCvToken(token)) return null;
  const { data } = await supabaseAdmin
    .from("cv_documents")
    .select("id, private_token, status, data, template_code, lang, accent_color, contact_email, created_at, updated_at")
    .eq("private_token", token)
    .maybeSingle();
  return data ?? null;
}

/**
 * Persists the (already validated) resume payload plus the denormalised columns
 * admin listings read. `updated_at` is written by application code because this
 * schema defines no updated_at triggers.
 */
export async function saveCvDocument(
  token: string,
  data: CvData,
  opts: { status?: CvDocument["status"]; contactEmail?: string | null } = {},
): Promise<{ updatedAt: string; status: CvDocument["status"] } | null> {
  if (!isValidCvToken(token)) return null;
  const now = new Date().toISOString();
  const patch: Record<string, unknown> = {
    data,
    template_code: data.template,
    lang: data.lang,
    accent_color: data.accent,
    updated_at: now,
  };
  if (opts.status) patch.status = opts.status;
  if (opts.contactEmail !== undefined) patch.contact_email = opts.contactEmail;

  const { data: row, error } = await supabaseAdmin
    .from("cv_documents")
    .update(patch)
    .eq("private_token", token)
    .select("updated_at, status")
    .maybeSingle();
  if (error || !row) return null;
  return { updatedAt: String(row.updated_at), status: row.status as CvDocument["status"] };
}

export async function deleteCvDocument(token: string): Promise<boolean> {
  if (!isValidCvToken(token)) return false;
  const { error } = await supabaseAdmin.from("cv_documents").delete().eq("private_token", token);
  return !error;
}

/**
 * Records that a paid export happened (admin reporting / §35 analytics).
 * Best-effort: a failure here must never block the buyer's download.
 */
export async function recordCvExport(token: string): Promise<void> {
  if (!isValidCvToken(token)) return;
  try {
    const { data } = await supabaseAdmin
      .from("cv_documents")
      .select("id, export_count")
      .eq("private_token", token)
      .maybeSingle();
    if (!data) return;
    await supabaseAdmin
      .from("cv_documents")
      .update({ export_count: Number(data.export_count ?? 0) + 1, last_export_at: new Date().toISOString() })
      .eq("id", data.id);
  } catch {
    // ignore — analytics only
  }
}

export interface CvProductPricing {
  code: string;
  basePrice: number;
  finalPrice: number;
  hasPromo: boolean;
  discountPercent: number;
  tagline: string;
  features: string[];
}

/**
 * Price always comes from the DB (§54 — no hard-coded pricing). Returns null
 * when the product row is missing/inactive so the UI can avoid advertising a
 * price it cannot actually charge.
 */
export async function getCvExportPricing(): Promise<CvProductPricing | null> {
  const { data } = await supabaseAdmin
    .from("cv_products")
    .select("*")
    .eq("code", CV_PRODUCT_CODE)
    .eq("is_active", true)
    .maybeSingle();
  if (!data) return null;
  const row = data as CvProduct;
  const pricing = resolvePackagePricing(row.price_idr, row.promo_price_idr, row.promo_percent);
  return {
    code: row.code,
    basePrice: pricing.basePrice,
    finalPrice: pricing.finalPrice,
    hasPromo: pricing.hasPromo,
    // No promo ⇒ the helper reports null; the UI shows a percentage only when a
    // promo is active, so 0 is the honest default here.
    discountPercent: pricing.discountPercent ?? 0,
    tagline: row.tagline || "",
    features: row.features ?? [],
  };
}