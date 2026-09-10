"use client";

import { useLang } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

/**
 * Reusable page-loading indicator. Rendered as the Suspense fallback and/or the
 * route-segment loading screen so navigation never feels silent — the browser
 * gets an instant spinner + label instead of a frozen page.
 */
export default function LoadingSpinner({
  label,
  className,
  size = "md",
}: {
  label?: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const { t } = useLang();
  const text = label || t("loading");
  const dims = { sm: "h-6 w-6 border-2", md: "h-10 w-10 border-2", lg: "h-14 w-14 border-4" }[size];
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("flex flex-col items-center justify-center py-12 text-center", className)}
    >
      <div className={cn(dims, "animate-spin rounded-full border-muted border-t-ring")} />
      {text && <p className="mt-4 text-sm text-muted-foreground">{text}</p>}
    </div>
  );
}