import type { ReactNode } from "react";
import type { BannerPlacement, PublicBanner } from "@/lib/repositories/public-content";
import BannerImage from "./banner-image";

/**
 * Server component that renders the active banners for a given placement
 * (§33). Home banners show as an image stack; `jobs_sidebar` banners render as
 * a narrow vertical block (for the jobs listings page).
 *
 * If `fallback` is provided it is rendered whenever no banner qualifies, so
 * pages can keep their existing static promo content until an admin adds one.
 */
export default function BannerSlot({
  placement,
  banners,
  fallback,
}: {
  placement: BannerPlacement;
  banners: PublicBanner[];
  fallback?: ReactNode;
}) {
  const placed = banners.filter((b) => b.placement === placement);

  if (placed.length === 0) {
    return fallback ? <>{fallback}</> : null;
  }

  if (placement === "jobs_sidebar") {
    return (
      <div className="space-y-4">
        {placed.map((b) => (
          <BannerImage key={b.id} banner={b} className="h-40 w-full rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="container-page space-y-5 pb-6 sm:pb-8">
      {placed.map((b, i) => (
        <BannerImage key={b.id} banner={b} className="aspect-[1200/300] h-auto w-full rounded-2xl" priority={i === 0} />
      ))}
    </div>
  );
}
