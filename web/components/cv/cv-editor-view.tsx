"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Loader2, Printer } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { CV_TEMPLATES } from "@/lib/cv/templates";
import CvPaginatedSheet from "./cv-paginated-sheet";
import CvIncompleteDialog, { missingCvSections } from "./cv-incomplete-dialog";
import { CV_ACCENT_PRESETS, type CvData, type CvSectionKey } from "@/lib/cv/resume";
import { CvForm, moveItem } from "./cv-form";
import CvCheckoutCard from "./cv-checkout-card";
import { copyText } from "@/lib/short-link";
import { cn } from "@/lib/utils";

/**
 * CV editor.
 *
 * Autosave rules (the part that is easy to get wrong):
 *  - the first render never saves, so merely opening a CV is a no-op write;
 *  - one save is in flight at a time; edits made while saving are queued and
 *    re-sent afterwards, so an older payload can never overwrite newer text.
 */
type SaveState = "idle" | "saving" | "saved" | "error";
type EditorTab = CvSectionKey | "design";

/**
 * The buyer's unfinished order, when one exists. Surfaced by the editor page so
 * the checkout card can offer "continue payment" / "change payment method"
 * instead of dead-ending an order that was closed mid-payment.
 */
export interface CvPendingPayment {
  externalId: string;
  amountIdr: number;
  resumeUrl: string | null;
}

/** Design tab: template, accent colour, document language, section order, private link. */
function DesignSection({
  data,
  onChange,
  token,
}: {
  data: CvData;
  onChange: (next: CvData) => void;
  token: string;
}) {
  const { t } = useLang();
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-medium text-foreground">{t("cv_design_template")}</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {CV_TEMPLATES.map((tpl) => (
            <button
              key={tpl.code}
              type="button"
              onClick={() => onChange({ ...data, template: tpl.code })}
              className={cn(
                "rounded-xl border p-3 text-left transition-colors",
                data.template === tpl.code
                  ? "border-primary ring-2 ring-primary/30"
                  : "border-border hover:bg-secondary",
              )}
            >
              <span
                className="mb-2 block h-1.5 w-full rounded-full"
                style={{ background: tpl.swatch.header }}
                aria-hidden="true"
              />
              <span className="block text-sm font-semibold text-foreground">{t(tpl.nameKey)}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{t(tpl.descKey)}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-foreground">{t("cv_design_accent")}</p>
        <div className="flex flex-wrap items-center gap-2">
          {CV_ACCENT_PRESETS.map((color) => (
            <button
              key={color}
              type="button"
              aria-label={color}
              onClick={() => onChange({ ...data, accent: color })}
              className={cn(
                "h-9 w-9 rounded-full border-2 transition-transform",
                data.accent === color ? "scale-110 border-foreground" : "border-transparent",
              )}
              style={{ background: color }}
            />
          ))}
          <input
            type="color"
            aria-label={t("cv_design_accent")}
            value={data.accent}
            onChange={(e) => onChange({ ...data, accent: e.target.value })}
            className="h-9 w-12 cursor-pointer rounded-lg border border-input bg-background"
          />
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-foreground">{t("cv_design_lang")}</p>
        <div className="flex flex-wrap gap-2">
          {(["id", "en"] as const).map((lng) => (
            <button
              key={lng}
              type="button"
              onClick={() => onChange({ ...data, lang: lng })}
              className={cn(
                "rounded-full px-4 py-2 text-sm font-semibold transition-colors",
                data.lang === lng
                  ? "bg-primary text-primary-foreground"
                  : "border border-border text-muted-foreground hover:text-foreground",
              )}
            >
              {lng === "id" ? "Bahasa Indonesia" : "English"}
            </button>
          ))}
        </div>
      </div>

      <SectionOrderEditor data={data} onChange={onChange} />
      <PrivateLinkCard token={token} />
    </div>
  );
}

/**
 * Live A4 preview, the CV (document) language switch, and the purchase panel.
 *
 * The language switch is deliberately prominent here — it changes the GENERATED
 * document (Indonesian for local employers, English for hotels and international
 * companies) independently of the site language, and it is the feature that
 * makes a Bali CV genuinely portable.
 */
function PreviewPane({
  data,
  purchased,
  token,
  priceIdr,
  returnedFromPayment,
  pendingPayment,
  accessExpiresAt,
  onChange,
}: {
  data: CvData;
  purchased: boolean;
  token: string;
  priceIdr: number | null;
  returnedFromPayment: boolean;
  pendingPayment?: CvPendingPayment | null;
  accessExpiresAt?: string | null;
  onChange: (next: CvData) => void;
}) {
  const { t } = useLang();
  const [pageCount, setPageCount] = useState(1);
  return (
    <div className="lg:sticky lg:top-32">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">{t("cv_tab_preview")}</p>
        {purchased ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
            <Check className="h-3 w-3" />
            PDF
          </span>
        ) : (
          <span className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">{t("cv_doc_lang")}</span>
            {(["id", "en"] as const).map((lng) => (
              <button
                key={lng}
                type="button"
                aria-label={lng === "id" ? "Bahasa Indonesia" : "English"}
                onClick={() => onChange({ ...data, lang: lng })}
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors",
                  data.lang === lng
                    ? "bg-primary text-primary-foreground"
                    : "border border-border text-muted-foreground hover:text-foreground",
                )}
              >
                {lng.toUpperCase()}
              </button>
            ))}
          </span>
        )}
      </div>
      <div className="max-h-[70vh] overflow-auto rounded-2xl border border-border bg-secondary/40 p-2 sm:p-3 lg:max-h-[calc(100vh-14rem)]">
        <div className="cv-preview-zoom mx-auto" style={{ width: "210mm" }}>
          <CvPaginatedSheet data={data} onPageCount={setPageCount} />
        </div>
      </div>
      {pageCount > 1 ? (
        <p className="mt-1 text-center text-xs font-semibold text-foreground">
          {t("cv_pages").replace("{n}", String(pageCount))}
        </p>
      ) : null}
      <p className="mt-1 rounded-xl bg-secondary/40 px-3 py-2 text-center text-[11px] leading-relaxed text-muted-foreground">
        {t("cv_multi_page_hint")}
      </p>
      <CvCheckoutCard
        token={token}
        data={data}
        priceIdr={priceIdr}
        purchased={purchased}
        returnedFromPayment={returnedFromPayment}
        pendingPayment={pendingPayment}
        accessExpiresAt={accessExpiresAt}
      />
    </div>
  );
}

export default function CvEditorView({
  token,
  initialData,
  purchased,
  priceIdr,
  returnedFromPayment,
  pendingPayment,
  accessExpiresAt,
}: {
  token: string;
  initialData: CvData;
  purchased: boolean;
  /** Current DB price of the CV product (0 = free). Null when unavailable. */
  priceIdr: number | null;
  /** True when the URL carries a gateway order id — poll for confirmation. */
  returnedFromPayment: boolean;
  /** Unfinished order (Snap closed mid-payment) — resume or change method. */
  pendingPayment?: CvPendingPayment | null;
  /** Paid access window end (ISO) — null when unpaid / no window. */
  accessExpiresAt?: string | null;
}) {
  const [data, setData] = useState<CvData>(initialData);
  const [tab, setTab] = useState<EditorTab>("summary");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [copied, setCopied] = useState(false);
  const [mobileTab, setMobileTab] = useState<"form" | "preview">("form");
  const [confirmDownload, setConfirmDownload] = useState(false);

  const firstRender = useRef(true);
  const latest = useRef<CvData>(initialData);
  const savingRef = useRef(false);
  const pendingRef = useRef(false);

  useEffect(() => {
    latest.current = data;
  }, [data]);

  const save = useCallback(async () => {
    if (savingRef.current) {
      pendingRef.current = true;
      return;
    }
    savingRef.current = true;
    setSaveState("saving");
    try {
      const res = await fetch(`/api/cv/${token}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: latest.current }),
      });
      if (!res.ok) throw new Error("SAVE_FAILED");
      setSaveState("saved");
    } catch {
      setSaveState("error");
    } finally {
      savingRef.current = false;
      if (pendingRef.current) {
        pendingRef.current = false;
        void save();
      }
    }
  }, [token]);

  // Debounced autosave, skipping the initial render.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const timer = setTimeout(() => void save(), 1200);
    return () => clearTimeout(timer);
  }, [data, save]);

  // Flush when the tab is hidden (phone switched apps, laptop closed, …).
  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === "hidden" && !savingRef.current) void save();
    };
    document.addEventListener("visibilitychange", onHidden);
    return () => document.removeEventListener("visibilitychange", onHidden);
  }, [save]);

  const publicPath = `/cv/${token}`;

  const copyLink = useCallback(async () => {
    const url = typeof window === "undefined" ? publicPath : `${window.location.origin}${publicPath}`;
    const ok = await copyText(url);
    setCopied(ok);
    if (ok) setTimeout(() => setCopied(false), 2500);
  }, [publicPath]);

  const missingSections = useMemo(() => missingCvSections(data), [data]);

  const doPrint = useCallback(() => {
    window.open(`${publicPath}/print`, "_blank", "noopener,noreferrer");
  }, [publicPath]);

  /**
   * Unpaid users are routed to the purchase panel. A paid download first warns
   * when obvious sections are still empty — advisory only, the user can
   * continue (an incomplete CV is sometimes exactly what is wanted).
   */
  const openPrint = useCallback(() => {
    if (!purchased) {
      setMobileTab("preview");
      setTimeout(() => {
        document.getElementById("cv-checkout")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 60);
      return;
    }
    if (missingSections.length) {
      setConfirmDownload(true);
      return;
    }
    doPrint();
  }, [doPrint, missingSections.length, purchased]);

  return (
    <div className="bg-secondary/30">
      <EditorActionBar
        copied={copied}
        onCopy={copyLink}
        onPrint={openPrint}
        saveState={saveState}
        mobileTab={mobileTab}
        onMobileTab={setMobileTab}
      />
      {purchased && accessExpiresAt ? <AccessBanner expiresAt={accessExpiresAt} /> : null}

      <div className="container-page py-4 sm:py-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
          <div className={cn("min-w-0 space-y-4", mobileTab === "preview" && "hidden lg:block")}>
            <SectionTabs tab={tab} onSelect={setTab} />
            <div className="rounded-2xl border border-border bg-background p-4 sm:p-5">
              {tab === "design" ? (
                <DesignSection data={data} onChange={setData} token={token} />
              ) : (
                <CvForm data={data} onChange={setData} section={tab} token={token} />
              )}
            </div>
          </div>

          <div className={cn("min-w-0", mobileTab === "form" && "hidden lg:block")}>
            <PreviewPane
              data={data}
              purchased={purchased}
              token={token}
              priceIdr={priceIdr}
              returnedFromPayment={returnedFromPayment}
              pendingPayment={pendingPayment}
              accessExpiresAt={accessExpiresAt}
              onChange={setData}
            />
          </div>
        </div>
      </div>

      {confirmDownload ? (
        <CvIncompleteDialog
          missing={missingSections}
          onCancel={() => setConfirmDownload(false)}
          onConfirm={() => {
            setConfirmDownload(false);
            doPrint();
          }}
        />
      ) : null}
    </div>
  );
}

/** Sticky bar: save status, copy-private-link, print/PDF action, and (on mobile)
 *  the Form <-> Preview toggle — so the preview button is always reachable. */
function EditorActionBar({
  copied,
  onCopy,
  onPrint,
  saveState,
  mobileTab,
  onMobileTab,
}: {
  copied: boolean;
  onCopy: () => void;
  onPrint: () => void;
  saveState: SaveState;
  mobileTab: "form" | "preview";
  onMobileTab: (next: "form" | "preview") => void;
}) {
  const { t } = useLang();
  const statusText =
    saveState === "saving"
      ? t("cv_saving")
      : saveState === "error"
        ? t("cv_save_error")
        : saveState === "saved"
          ? t("cv_saved")
          : "";

  return (
    <div className="no-print sticky top-16 z-30 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="container-page py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              href="/cv"
              className="whitespace-nowrap text-sm font-semibold text-muted-foreground hover:text-foreground"
            >
              ← {t("cv_editor_title")}
            </Link>
            {statusText ? (
              <span
                aria-live="polite"
                className={cn(
                  "flex min-w-0 items-center gap-1 truncate text-xs",
                  saveState === "error" ? "font-medium text-destructive" : "text-muted-foreground",
                )}
              >
                {saveState === "saving" ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                {statusText}
              </span>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onCopy} className="rounded-full">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span className="hidden sm:inline">{copied ? t("cv_copied") : t("cv_copy_link")}</span>
            </Button>
            <Button type="button" size="sm" onClick={onPrint} className="rounded-full">
              <Printer className="h-4 w-4" />
              {t("cv_print")}
            </Button>
          </div>
        </div>

        {/* Mobile only: Form <-> Preview toggle, kept inside the sticky bar so the
            preview button can never be hidden or overlapped. */}
        <div className="mt-2 flex gap-2 rounded-full lg:hidden">
          <MobileTabButton
            active={mobileTab === "form"}
            onClick={() => onMobileTab("form")}
            label={t("cv_tab_form")}
          />
          <MobileTabButton
            active={mobileTab === "preview"}
            onClick={() => onMobileTab("preview")}
            label={t("cv_tab_preview")}
          />
        </div>
      </div>
    </div>
  );
}

/** Reorders the printed sections (up/down). */
function SectionOrderEditor({ data, onChange }: { data: CvData; onChange: (next: CvData) => void }) {
  const { t } = useLang();
  // Section i18n keys mirror the data keys, except `summary` → "Data Diri".
  const label = (key: CvSectionKey) => (key === "summary" ? t("cv_step_basics") : t(`cv_step_${key}`));
  const btn =
    "inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary disabled:opacity-30";

  return (
    <div>
      <p className="mb-2 text-sm font-medium text-foreground">{t("cv_sections_order")}</p>
      <ul className="space-y-2">
        {data.sectionOrder.map((key, index) => (
          <li key={key} className="flex items-center justify-between rounded-xl border border-border px-3 py-2">
            <span className="text-sm text-foreground">{label(key)}</span>
            <span className="flex items-center gap-1">
              <button
                type="button"
                aria-label={t("cv_move_up")}
                disabled={index === 0}
                onClick={() =>
                  onChange({ ...data, sectionOrder: moveItem(data.sectionOrder, index, index - 1) })
                }
                className={btn}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={t("cv_move_down")}
                disabled={index === data.sectionOrder.length - 1}
                onClick={() =>
                  onChange({ ...data, sectionOrder: moveItem(data.sectionOrder, index, index + 1) })
                }
                className={btn}
              >
                ↓
              </button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The private edit link — the only way back into a CV (there are no accounts). */
function PrivateLinkCard({ token }: { token: string }) {
  const { t } = useLang();
  const [copied, setCopied] = useState(false);

  const copyPrivateLink = async () => {
    const ok = await copyText(`${window.location.origin}/cv/${token}`);
    setCopied(ok);
    if (ok) setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="rounded-xl border border-border bg-secondary/40 p-4">
      <p className="text-sm font-semibold text-foreground">{t("cv_link_title")}</p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t("cv_link_note")}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="sm" onClick={copyPrivateLink} className="rounded-full">
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? t("cv_copied") : t("cv_copy_link")}
        </Button>
        <a
          href={`/cv/${token}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          {t("cv_link_open")}
        </a>
      </div>
    </div>
  );
}

function MobileTabButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex-1 rounded-full px-4 py-2 text-sm font-semibold transition-colors",
        active ? "bg-primary text-primary-foreground" : "border border-border bg-background text-muted-foreground",
      )}
    >
      {label}
    </button>
  );
}

/**
 * Paid access window banner (migration 021): persistent, under the toolbar —
 * "Aktif sampai <date> (<n> hari lagi)". Amber under 7 days.
 */
function AccessBanner({ expiresAt }: { expiresAt: string }) {
  const { t } = useLang();
  const parsed = Date.parse(expiresAt);
  const daysLeft = Number.isFinite(parsed) ? Math.max(0, Math.ceil((parsed - Date.now()) / 86_400_000)) : null;
  let dateLabel = expiresAt;
  if (Number.isFinite(parsed)) {
    try {
      dateLabel = new Date(parsed).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
    } catch {
      // keep raw value
    }
  }
  const urgent = daysLeft !== null && daysLeft <= 7;
  return (
    <div className="container-page pt-3">
      <p
        className={cn(
          "rounded-xl border px-3 py-2 text-center text-xs font-medium",
          urgent ? "border-amber-300 bg-amber-50 text-amber-800" : "border-border bg-card text-muted-foreground",
        )}
      >
        {t("cv_access_until").replace("{date}", dateLabel)}
        {daysLeft !== null ? ` · ${t("cv_access_days_left").replace("{n}", String(daysLeft))}` : ""}
      </p>
    </div>
  );
}

/** Section switcher — wraps instead of scrolling horizontally, so on mobile a
 *  chip is never half-cut at the right edge (which reads as page overflow). */
function SectionTabs({ tab, onSelect }: { tab: EditorTab; onSelect: (tab: EditorTab) => void }) {
  const { t } = useLang();
  const items: { key: EditorTab; label: string }[] = [
    { key: "summary", label: t("cv_step_basics") },
    { key: "experience", label: t("cv_step_experience") },
    { key: "education", label: t("cv_step_education") },
    { key: "skills", label: t("cv_step_skills") },
    { key: "languages", label: t("cv_step_languages") },
    { key: "certifications", label: t("cv_step_certifications") },
    { key: "design", label: t("cv_step_design") },
  ];
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          onClick={() => onSelect(item.key)}
          className={cn(
            "rounded-full px-4 py-2 text-sm font-semibold transition-colors",
            tab === item.key
              ? "bg-primary text-primary-foreground"
              : "border border-border bg-background text-muted-foreground hover:text-foreground",
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}