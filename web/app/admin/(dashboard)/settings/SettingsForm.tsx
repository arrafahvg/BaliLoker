"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, AlertCircle, Globe, CalendarClock, CreditCard, ArrowRight, Image as ImageIcon, Loader2, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import PageHeader from "@/components/layout/page-header";
import type { FloatingSocialLink } from "@/lib/floating-social-links";
import { updateSettingsAction, type SettingsResult } from "../actions";
import SocialLinksEditor from "./SocialLinksEditor";

interface CurrentSettings {
  siteName: string;
  siteTagline: string;
  siteLogoUrl: string;
  faviconUrl: string;
  contactEmail: string;
  contactAddress: string;
  contactWhatsapp: string;
  contactInstagram: string;
  floatingSocialLinks: FloatingSocialLink[];
  jobArchiveAfterDays: unknown;
  paymentExpiryHours: unknown;
  postingMaxActivePerCompany: unknown;
  postingMaxPositions: unknown;
  moderationNotificationEmail: string;
}

interface PackageRow {
  code: string;
  priceIdr: number;
  durationDays: number;
  featuredDays: number;
  tier: string;
  tagline: string;
  isActive: boolean;
  promoPriceIdr: number | null;
  promoPercent: number | null;
}

function fmtIdr(n: number): string {
  return "Rp" + n.toLocaleString("id-ID");
}

function effectivePkgPrice(p: { priceIdr: number; promoPriceIdr: number | null; promoPercent: number | null }): number {
  if (p.promoPriceIdr != null) return p.promoPriceIdr;
  if (p.promoPercent != null) return Math.round((p.priceIdr * (100 - p.promoPercent)) / 100);
  return p.priceIdr;
}

function pkgPromoPct(p: { priceIdr: number; promoPriceIdr: number | null; promoPercent: number | null }): number {
  if (p.promoPercent != null) return p.promoPercent;
  if (p.promoPriceIdr != null) return Math.round((1 - p.promoPriceIdr / p.priceIdr) * 100);
  return 0;
}

const TIER_COLORS: Record<string, string> = {
  premium: "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950 dark:text-purple-300",
  featured: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300",
  normal: "bg-secondary text-secondary-foreground border-border",
};

type Notice = { type: "success" | "error"; message: string } | null;

/** Two branding upload fields sharing one form (hidden inputs carry the URLs). */
function BrandingFields({ initialLogo, initialFavicon }: { initialLogo: string; initialFavicon: string }) {
  const [logo, setLogo] = useState(initialLogo);
  const [favicon, setFavicon] = useState(initialFavicon);
  return (
    <>
      <ImageUploadField
        label="Platform logo"
        hint="Shown in the site header next to the site name. PNG/WebP, max 1 MB."
        name="site_logo_url"
        initialUrl={logo}
        onUploaded={setLogo}
      />
      <ImageUploadField
        label="Favicon"
        hint="Browser tab icon. PNG/ICO works best, max 1 MB."
        name="favicon_url"
        initialUrl={favicon}
        onUploaded={setFavicon}
      />
    </>
  );
}

/**
 * Uploads an image via POST /api/upload (bucket=logos) and keeps the resulting
 * public URL in a hidden input of the surrounding branding form.
 */
function ImageUploadField({
  label,
  hint,
  name,
  initialUrl,
  onUploaded,
}: {
  label: string;
  hint: string;
  name: string;
  initialUrl: string;
  onUploaded: (url: string) => void;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const upload = (file: File) => {
    setError("");
    if (!["image/png", "image/jpeg", "image/webp", "image/x-icon", "image/svg+xml"].includes(file.type)) {
      setError("Use PNG, JPG, WebP, or ICO.");
      return;
    }
    if (file.size > 1024 * 1024) {
      setError("Max file size is 1 MB.");
      return;
    }
    setUploading(true);
    const body = new FormData();
    body.append("file", file);
    body.append("bucket", "logos");
    fetch("/api/upload", { method: "POST", body })
      .then((r) => r.json() as Promise<{ url?: string; error?: string }>)
      .then((data) => {
        if (data.url) {
          setUrl(data.url);
          onUploaded(data.url);
        } else setError(data.error ?? "Upload failed.");
      })
      .catch(() => setError("Upload failed."))
      .finally(() => setUploading(false));
  };

  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-secondary/50">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={label} className="h-full w-full object-contain" />
          ) : (
            <ImageIcon className="h-5 w-5 text-muted-foreground" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <Input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/x-icon,image/svg+xml"
            className="py-1.5 text-xs"
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload(f);
            }}
          />
          {url && (
            <button
              type="button"
              className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive"
              onClick={() => {
                setUrl("");
                onUploaded("");
              }}
            >
              <X className="h-3 w-3" /> Remove (revert to default)
            </button>
          )}
        </div>
        {uploading && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
      </div>
      <input type="hidden" name={name} value={url} />
      <p className="text-xs text-muted-foreground">{hint}</p>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export default function SettingsForm({
  current,
  packages,
}: {
  current: CurrentSettings;
  packages: PackageRow[];
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);
  const [isPending, startTransition] = useTransition();

  const runAction = async (action: () => Promise<SettingsResult>) => {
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

  const submitSection = (section: "general" | "branding" | "lifecycle" | "social") => (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.append("section", section);
    runAction(() => updateSettingsAction({}, fd));
  };

  const field = (label: string, id: string, name: string, defaultValue?: string) => (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={name} defaultValue={defaultValue} />
    </div>
  );

  const numberField = (label: string, id: string, name: string, defaultValue: unknown, hint: string) => (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={name} type="number" min="0" defaultValue={String(defaultValue ?? "")} />
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );

  const saveButton = () => (
    <Button type="submit" size="sm" disabled={busy || isPending}>
      <Check className="h-4 w-4" />
      Save
    </Button>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Site details, listing lifecycle rules and pricing. Saved across the platform — no code or JSON needed."
      />

      {notice && (
        <div
          role="alert"
          className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-sm ${
            notice.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200"
              : "bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200"
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.type === "success" ? <Check className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
            {notice.message}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-xs font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* ── General / site details (writes cms_settings) ── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-primary" /> Site Details
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submitSection("general")} className="grid gap-4 sm:grid-cols-2">
            {field("Site name", "site-name", "site_name", current.siteName)}
            {field("Tagline / meta description", "site-tagline", "site_tagline", current.siteTagline)}
            {field("Contact email", "contact-email", "contact_email", current.contactEmail)}
            {field("Contact address", "contact-address", "contact_address", current.contactAddress)}
            {field("WhatsApp number", "contact-whatsapp", "contact_whatsapp", current.contactWhatsapp)}
            {field("Instagram handle", "contact-instagram", "contact_instagram", current.contactInstagram)}
            {field("Moderation notification email", "moderation-email", "moderation_notification_email", current.moderationNotificationEmail)}
            <p className="-mt-2 text-xs text-muted-foreground sm:col-span-2">
              Leave blank to notify all active admin accounts. Enter an address to route moderation alerts only to that mailbox.
            </p>
            <div className="sm:col-span-2 flex justify-end">{saveButton()}</div>
          </form>
        </CardContent>
      </Card>

      {/* ── Branding: platform logo + favicon (writes cms_settings) ── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-primary" /> Branding
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submitSection("branding")} className="grid gap-4 sm:grid-cols-2">
            <BrandingFields initialLogo={current.siteLogoUrl} initialFavicon={current.faviconUrl} />
            <div className="sm:col-span-2 flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                Changes apply site-wide after saving (header logo + browser tab icon).
              </p>
              {saveButton()}
            </div>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Share2 className="h-4 w-4 text-primary" /> Floating Social Panel
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submitSection("social")} className="space-y-5">
            <p className="text-sm text-muted-foreground">
              Manage the links shown in the docked panel. Logos for all enabled links appear on the
              collapsed tab. Text can be customized separately for Indonesian and English.
            </p>
            <SocialLinksEditor initialLinks={current.floatingSocialLinks} />
            <div className="flex justify-end">{saveButton()}</div>
          </form>
        </CardContent>
      </Card>
      {/* ── Listing lifecycle (writes system_settings) ── */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-primary" /> Listings & Payments
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submitSection("lifecycle")} className="grid gap-4 sm:grid-cols-2">
            {numberField(
              "Keep closed listings online (days)",
              "archive-days",
              "job_archive_after_days",
              current.jobArchiveAfterDays,
              "How long an expired listing stays publicly visible before it is auto-archived from the site."
            )}
            {numberField(
              "Unpaid payment expiry (hours)",
              "payment-hours",
              "payment_expiry_hours",
              current.paymentExpiryHours,
              "After this many hours, a pending (unpaid) payment is auto-cancelled and the employer can retry."
            )}
            {numberField(
              "Max active listings per company",
              "max-active",
              "posting_max_active_per_company",
              current.postingMaxActivePerCompany,
              "Soft cap on simultaneously active listings owned by a single company."
            )}
            {numberField(
              "Max positions per submission",
              "max-positions",
              "posting_max_positions",
              current.postingMaxPositions,
              "Maximum number of open positions allowed in one listing."
            )}
            <div className="sm:col-span-2 flex justify-end">{saveButton()}</div>
          </form>
        </CardContent>
      </Card>

      {/* ── Pricing & packages (read-only, managed in /admin/packages) ── */}
      <Card>
        <CardHeader className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-primary" /> Pricing & Packages
          </CardTitle>
          <Link
            href="/admin/packages"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-secondary"
          >
            Manage Packages
            <ArrowRight className="h-4 w-4" />
          </Link>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Prices and durations are edited in the Packages manager. Current tiers:
          </p>
          <div className="mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border">
            {packages.map((p) => (
              <div key={p.code} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  <Badge className={TIER_COLORS[p.tier]}>{p.code}</Badge>
                  <span className="truncate text-sm text-foreground">
                    {p.promoPriceIdr != null || p.promoPercent != null ? (
                      <>
                        <span className="text-emerald-600 dark:text-emerald-400">{fmtIdr(effectivePkgPrice(p))}</span>{" "}
                        <span className="text-muted-foreground line-through">{fmtIdr(p.priceIdr)}</span>{" "}
                        <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          -{pkgPromoPct(p)}%
                        </span>
                      </>
                    ) : (
                      fmtIdr(p.priceIdr)
                    )}
                    <span className="text-muted-foreground">
                      {" "}· {p.durationDays}d live{p.featuredDays ? `, ${p.featuredDays}d featured` : ""}
                    </span>
                  </span>
                </div>
                {!p.isActive && <Badge variant="secondary">inactive</Badge>}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
