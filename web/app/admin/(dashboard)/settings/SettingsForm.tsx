"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, AlertCircle, Globe, CalendarClock, CreditCard, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import PageHeader from "@/components/layout/page-header";
import { updateSettingsAction, type SettingsResult } from "../actions";

interface CurrentSettings {
  siteName: string;
  siteTagline: string;
  contactEmail: string;
  contactAddress: string;
  contactWhatsapp: string;
  contactInstagram: string;
  jobArchiveAfterDays: unknown;
  paymentExpiryHours: unknown;
  postingMaxActivePerCompany: unknown;
  postingMaxPositions: unknown;
}

interface PackageRow {
  code: string;
  priceIdr: number;
  durationDays: number;
  featuredDays: number;
  tier: string;
  tagline: string;
  isActive: boolean;
}

function fmtIdr(n: number): string {
  return "Rp" + n.toLocaleString("id-ID");
}

const TIER_COLORS: Record<string, string> = {
  premium: "bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-950 dark:text-purple-300",
  featured: "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300",
  normal: "bg-secondary text-secondary-foreground border-border",
};

type Notice = { type: "success" | "error"; message: string } | null;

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

  const submitSection = (section: "general" | "lifecycle") => (e: React.FormEvent<HTMLFormElement>) => {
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
            <div className="sm:col-span-2 flex justify-end">{saveButton()}</div>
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
                    {fmtIdr(p.priceIdr)}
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
