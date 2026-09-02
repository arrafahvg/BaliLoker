/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/utils";

interface LogoImageProps {
  src?: string;
  alt: string;
  name: string;
  className?: string;
}

export function LogoImage({ src, alt, name, className }: LogoImageProps) {
  if (!src) {
    return (
      <div
        className={cn(
          "flex h-full w-full items-center justify-center text-sm font-bold text-muted-foreground",
          className
        )}
      >
        {name.slice(0, 2).toUpperCase()}
      </div>
    );
  }
  return <img src={src} alt={alt} loading="lazy" className={cn("h-full w-full object-cover", className)} />;
}