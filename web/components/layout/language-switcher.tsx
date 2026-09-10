"use client";

import { useLang } from "@/lib/i18n/context";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import type { Lang } from "@/types";

export default function LanguageSwitcher({ className }: { className?: string }) {
  const router = useRouter();
  const { lang, setLang } = useLang();
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border border-border bg-card p-0.5 text-xs font-semibold",
        className
      )}
    >
      {(["id", "en"] as Lang[]).map((l) => (
        <button
          key={l}
          onClick={() => {
            setLang(l);
            // router.refresh() re-fetches server components (e.g. the manage
            // job view) so they pick up the updated balikerja_lang cookie.
            router.refresh();
          }}
          className={cn(
            "rounded-full px-2.5 py-1 uppercase transition-colors",
            lang === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
          )}
          aria-pressed={lang === l}
        >
          {l}
        </button>
      ))}
    </div>
  );
}