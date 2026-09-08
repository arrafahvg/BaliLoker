"use client";

import { cn } from "@/lib/utils";
import { useState } from "react";
import { ImageOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { PublicBanner } from "@/lib/repositories/public-content";

/**
 * Client banner image (§33) with a graceful broken-image fallback: if the
 * stored URL fails to load, render a labelled placeholder instead of an empty
 * layout gap.
 */
export default function BannerImage({
  banner,
  className,
  priority = false,
}: {
  banner: PublicBanner;
  className: string;
  priority?: boolean;
}) {
  const [broken, setBroken] = useState(false);

  const img =
    !broken ? (
      <Image
        src={banner.imageUrl}
        alt={banner.title}
        fill
        priority={priority}
        onError={() => setBroken(true)}
        className="object-cover"
        sizes="(max-width: 768px) 100vw, 1200px"
        unoptimized={banner.imageUrl.startsWith("http")}
      />
    ) : null;

  const fallback = (
    <div
      className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-muted text-muted-foreground"
      aria-hidden="true"
    >
      <ImageOff className="h-8 w-8 opacity-60" />
      <span className="px-4 text-center text-xs font-medium line-clamp-2">{banner.title}</span>
    </div>
  );

  const inner = (
    <>
      {img}
      {broken && fallback}
    </>
  );

  const base = cn(
    "relative overflow-hidden border border-border bg-muted",
    className
  );

  if (!banner.linkUrl || broken) {
    return (
      <div className={base} role="img" aria-label={banner.title}>
        {inner}
      </div>
    );
  }

  // Only allow http(s) links; treat everything else as a plain image.
  const safe = /^https?:\/\//i.test(banner.linkUrl);

  return (
    <Link
      href={safe ? banner.linkUrl : "#"}
      className={cn(base, "block")}
      aria-label={banner.title}
      target={safe ? "_blank" : undefined}
      rel={safe ? "noopener noreferrer" : undefined}
    >
      {inner}
    </Link>
  );
}