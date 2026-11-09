import type { Metadata } from "next";
import AdminDashboardLayout from "../admin-shell";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin-auth";
import {
  DEFAULT_FLOATING_SOCIAL_LINKS,
  parseFloatingSocialLinks,
} from "@/lib/floating-social-links";
import { DEFAULT_MODERATION_NOTIFICATION_EMAIL } from "@/lib/email/notifications";
import SettingsForm from "./SettingsForm";

export const metadata: Metadata = {
  title: "Settings — BaliKerja Admin",
  robots: { index: false, follow: false },
};

/** Pulls the current value of a setting key from the given rows. */
function readSetting(rows: { key: string; value: unknown }[], key: string, fallback: unknown = "") {
  const row = rows.find((r) => r.key === key);
  return row ? row.value : fallback;
}

/**
 * Unified platform + site settings (spec §54/§81). Presents an admin-friendly,
 * form-based view over cms_settings / system_settings instead of raw JSON.
 */
export default async function SettingsPage() {
  await requireAdmin("settings");

  const [cmsRes, sysRes, pkgRes] = await Promise.all([
    supabaseAdmin.from("cms_settings").select("key, value"),
    supabaseAdmin.from("system_settings").select("key, value"),
    supabaseAdmin
      .from("job_packages")
      .select("code, price_idr, duration_days, featured_days, tier, tagline, is_active, promo_price_idr, promo_percent")
      .order("sort_order", { ascending: true })
      .order("price_idr", { ascending: true }),
  ]);
  if (cmsRes.error) throw new Error(`CMS_SETTINGS_FAILED: ${cmsRes.error.message}`);
  if (sysRes.error) throw new Error(`SYSTEM_SETTINGS_FAILED: ${sysRes.error.message}`);
  if (pkgRes.error) throw new Error(`PACKAGES_FAILED: ${pkgRes.error.message}`);

  const cms = cmsRes.data ?? [];
  const sys = sysRes.data ?? [];
  const moderationNotificationEmail = String(readSetting(sys, "moderation_notification_email", "")).trim();

  const current = {
    siteName: String(readSetting(cms, "site_name", "BaliKerja")),
    siteTagline: String(readSetting(cms, "site_tagline", "")),
    siteLogoUrl: String(readSetting(cms, "site_logo_url", "")),
    faviconUrl: String(readSetting(cms, "favicon_url", "")),
    contactEmail: String(readSetting(cms, "contact_email", "")),
    contactAddress: String(readSetting(cms, "contact_address", "")),
    contactWhatsapp: String(readSetting(cms, "contact_whatsapp", "")),
    contactInstagram: String(readSetting(cms, "contact_instagram", "")),
    floatingSocialLinks: parseFloatingSocialLinks(
      readSetting(cms, "floating_social_links", DEFAULT_FLOATING_SOCIAL_LINKS)
    ),
    jobArchiveAfterDays: readSetting(sys, "job_archive_after_days", 180),
    paymentExpiryHours: readSetting(sys, "payment_expiry_hours", 24),
    postingMaxActivePerCompany: readSetting(sys, "posting_max_active_per_company", 50),
    postingMaxPositions: readSetting(sys, "posting_max_positions", 99),
    moderationNotificationEmail: moderationNotificationEmail.toLowerCase() === DEFAULT_MODERATION_NOTIFICATION_EMAIL
      ? ""
      : moderationNotificationEmail,
  };

  const packages = (pkgRes.data ?? []).map((p) => ({
    code: p.code,
    priceIdr: p.price_idr,
    durationDays: p.duration_days,
    featuredDays: p.featured_days,
    tier: p.tier,
    tagline: p.tagline,
    isActive: p.is_active,
    promoPriceIdr: p.promo_price_idr ?? null,
    promoPercent: p.promo_percent ?? null,
  }));

  return (
    <AdminDashboardLayout>
      <SettingsForm current={current} packages={packages} />
    </AdminDashboardLayout>
  );
}
