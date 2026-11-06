"use client";

import { useLang } from "@/lib/i18n/context";
import { FloatingCTA } from "@/components/ui/floating-cta";
import { parseFloatingSocialLinks } from "@/lib/floating-social-links";

export interface FloatingInstagramCTAProps {
  id?: string;
  settings?: Record<string, unknown>;
  draggable?: boolean;
  persistPosition?: boolean;
  storageKey?: string;
  className?: string;
}

export function FloatingInstagramCTA({
  id = "balikerja-instagram-cta",
  settings,
  draggable = true,
  persistPosition = true,
  storageKey = "balikerja:floating-instagram-cta:panel-position",
  className,
}: FloatingInstagramCTAProps) {
  const { lang, t } = useLang();
  const socialLinks = parseFloatingSocialLinks(settings?.floating_social_links).filter(
    (link) => link.enabled && isWebUrl(link.href)
  );
  if (socialLinks.length === 0) return null;

  return (
    <FloatingCTA
      id={id}
      title={socialLinks[0][lang === "en" ? "titleEn" : "titleId"] || socialLinks[0].platform}
      socialLinks={socialLinks}
      lang={lang}
      draggable={draggable}
      persistPosition={persistPosition}
      storageKey={storageKey}
      collapseAriaLabel={t("instagram_cta_collapse")}
      dragHandleAriaLabel={t("instagram_cta_drag_hint")}
      expandAriaLabel={t("instagram_cta_expand")}
      dragAnnouncement={t("instagram_cta_docked_announcement")}
      dockAnnouncement={t("instagram_cta_side_announcement")}
      className={className}
    />
  );
}

function isWebUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export default FloatingInstagramCTA;
