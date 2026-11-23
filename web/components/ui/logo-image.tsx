"use client";

/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";
import { useState } from "react";
import Image from "next/image";

interface LogoImageProps {
  src?: string;
  alt: string;
  name: string;
  /** Optional category icon (Lucide component) shown when no logo is uploaded. */
  icon?: React.ComponentType<{ className?: string }> | null;
  className?: string;
}

export function LogoImage({ src, alt, name, icon, className }: LogoImageProps) {
  const [broken, setBroken] = useState(false);

  if (!src || broken) {
    // No uploaded logo (or the URL failed to load) → show the job's category
    // icon, falling back to the company monogram if no icon is available
    // (spec §12/§22/§23).
    const Icon = icon;
    return (
      <div
        className={cn(
          "flex h-full w-full items-center justify-center text-sm font-bold text-muted-foreground",
          className
        )}
      >
        {Icon ? (
          <Icon className="h-6 w-6" aria-hidden="true" />
        ) : (
          name.slice(0, 2).toUpperCase()
        )}
      </div>
    );
  }
  return (
    <Image
      src={src}
      alt={alt}
      width={48}
      height={48}
      loading="lazy"
      decoding="async"
      onError={() => setBroken(true)}
      className={cn("h-full w-full object-cover", className)}
      sizes="(max-width: 768px) 48px, 48px"
      unoptimized={src.startsWith("http") && !src.includes("supabase")}
    />
  );
}