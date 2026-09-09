"use client";

import { useState } from "react";
import { Check, Copy, Link2, LinkIcon } from "lucide-react";
import { shortenUrl, copyText } from "@/lib/short-link";

/**
 * Copy-to-clipboard shortcut for the private Manage Job link, shown inside the
 * keep-link-safe warning on the management page. Tries to shorten the link via
 * /api/shorten (is.gd) first — always falls back to the full URL.
 */
export default function CopyLinkButton({ token }: { token: string }) {
  const [copied, setCopied] = useState<null | "short" | "full">(null);
  const [working, setWorking] = useState(false);
  const url = typeof window === "undefined" ? "" : `${window.location.origin}/manage/job/${token}`;

  const copy = async () => {
    setWorking(true);
    // Best-effort shorten; the full URL is the guaranteed fallback.
    const short = await shortenUrl(`${window.location.origin}/manage/job/${token}`);
    const text = short ?? `${window.location.origin}/manage/job/${token}`;
    const ok = await copyText(text);
    setWorking(false);
    if (ok) {
      setCopied(short ? "short" : "full");
      setTimeout(() => setCopied(null), 2500);
    }
  };

  return (
    <div className="mt-3 rounded-xl border border-amber-300 bg-background/80 p-3 dark:border-amber-700">
      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-amber-950 dark:text-amber-200">
        <Link2 className="h-3.5 w-3.5" /> Link Kelola Lowongan
      </p>
      <div className="mt-1.5 flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-lg bg-secondary/70 px-2.5 py-1.5 text-xs text-foreground">
          {url || `/manage/job/${token}`}
        </code>
        <button
          type="button"
          onClick={() => void copy()}
          disabled={working}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {working ? "Menyalin…" : copied ? "Tersalin!" : "Salin Link"}
        </button>
      </div>
      {copied === "short" && (
        <p className="mt-1.5 flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400">
          <LinkIcon className="h-3 w-3" /> Link versi singkat telah disalin — tetap arahkan ke halaman ini.
        </p>
      )}
      {copied === "full" && (
        <p className="mt-1.5 text-[11px] text-muted-foreground">Link lengkap disalin (layanan pemendek sedang tidak tersedia).</p>
      )}
    </div>
  );
}
