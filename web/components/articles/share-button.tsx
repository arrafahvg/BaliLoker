"use client";

import { useState } from "react";
import { Share2, Check } from "lucide-react";
import { useLang } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

interface ShareButtonProps {
  /** Absolute URL to share (e.g. https://bali-kerja.com/artikel/slug). */
  url: string;
  /** Title shown in the share sheet / WhatsApp message. */
  title: string;
  /** Optional description pre-filled in the share message. */
  description?: string;
  size?: "sm" | "md";
}

export default function ShareButton({
  url,
  title,
  description,
  size = "md",
}: ShareButtonProps) {
  const { t, lang } = useLang();
  const [copied, setCopied] = useState(false);

  const label = t("share");
  const copiedLabel = t("share_copied");

  const handleClick = async () => {
    // Web Share API (native share sheet — opens WhatsApp, social, etc. on mobile).
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title,
          text: description || title,
          url,
        });
        return;
      } catch {
        // User cancelled or sharing not available — fall through to clipboard.
      }
    }

    // Fallback: copy the absolute URL to the clipboard.
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard not available (e.g. insecure context); nothing more to do.
    }
  };

  const isSmall = size === "sm";
  const base = "flex items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-secondary transition-colors";
  const iconSize = isSmall ? "h-3.5 w-3.5" : "h-4 w-4";

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={copied ? copiedLabel : `${label} artikel`}
      title={copied ? copiedLabel : `${label} artikel`}
      className={cn(
        base,
        isSmall ? "px-2 py-1" : "px-2.5 py-1.5",
        copied ? "bg-primary text-primary-foreground border-primary" : ""
      )}
    >
      {copied ? (
        <Check className={iconSize} />
      ) : (
        <Share2 className={iconSize} />
      )}
      <span>{copied ? copiedLabel : label}</span>
    </button>
  );
}
