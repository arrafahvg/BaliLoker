"use client";

import * as React from "react";
import { useLang } from "@/lib/i18n/context";
import { FloatingCTA, type FloatingCTAProps } from "@/components/ui/floating-cta";

/**
 * Standard Instagram Glyph SVG (camera contour, lens circle, and flash dot).
 */
function InstagramGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

export interface FloatingInstagramCTAProps extends Partial<FloatingCTAProps> {
  instagramUrl?: string;
  instagramHandle?: string;
}

export function FloatingInstagramCTA({
  id = "balikerja-instagram-cta",
  instagramUrl = "https://www.instagram.com/bali_kerja/",
  instagramHandle = "@bali_kerja",
  title,
  description,
  ctaText,
  badgeText = "Instagram",
  position = "bottom-right",
  draggable = true,
  edgeSnap = true,
  persistPosition = true,
  storageKey = "balikerja:floating-instagram-cta:position",
  showCloseButton = true,
  className,
  ...restProps
}: FloatingInstagramCTAProps) {
  const { t } = useLang();

  const resolvedTitle = title ?? t("instagram_cta_title");
  const resolvedDesc = description ?? t("instagram_cta_desc");
  const resolvedCta = ctaText ?? t("instagram_cta_button");
  const resolvedCloseLabel = t("instagram_cta_close");
  const resolvedDragLabel = t("instagram_cta_drag_hint");

  return (
    <FloatingCTA
      id={id}
      title={resolvedTitle}
      description={resolvedDesc}
      ctaText={resolvedCta}
      href={instagramUrl}
      handle={instagramHandle}
      badgeText={badgeText}
      position={position}
      draggable={draggable}
      edgeSnap={edgeSnap}
      persistPosition={persistPosition}
      storageKey={storageKey}
      showCloseButton={showCloseButton}
      closeAriaLabel={resolvedCloseLabel}
      dragHandleAriaLabel={resolvedDragLabel}
      icon={
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] p-2 text-white shadow-md shadow-[#dc2743]/20">
          <InstagramGlyph className="h-5 w-5" />
        </div>
      }
      className={className}
      {...restProps}
    />
  );
}

export default FloatingInstagramCTA;
