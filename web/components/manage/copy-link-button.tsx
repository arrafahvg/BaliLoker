"use client";

import { useState } from "react";
import { Check, Copy, Link2 } from "lucide-react";

/**
 * Copy-to-clipboard shortcut for the private Manage Job link, shown inside the
 * keep-link-safe warning on the management page so employers can store it fast.
 */
export default function CopyLinkButton({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);
  const url = typeof window === "undefined" ? "" : `${window.location.origin}/manage/job/${token}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/manage/job/${token}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (e.g. insecure context) — user can select the text.
    }
  };

  return (
    <div className="mt-3 rounded-xl border border-amber-300 bg-background/80 p-3 dark:border-amber-700">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
        <Link2 className="h-3.5 w-3.5" /> Link Kelola Lowongan
      </p>
      <div className="mt-1.5 flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-lg bg-secondary/70 px-2.5 py-1.5 text-xs text-foreground">
          {url || `/manage/job/${token}`}
        </code>
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Tersalin!" : "Salin Link"}
        </button>
      </div>
    </div>
  );
}
