import React from "react";
import { useLang } from "@/i18n/LanguageContext";
import { cn } from "@/lib/utils";

export default function LanguageSwitcher({ className }) {
  const { lang, setLang } = useLang();
  return (
    <div className={cn("inline-flex items-center rounded-full border border-border bg-card p-0.5 text-xs font-semibold", className)}>
      <button
        onClick={() => setLang("id")}
        className={cn(
          "rounded-full px-2.5 py-1 transition-colors",
          lang === "id" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
        )}
        aria-pressed={lang === "id"}
      >
        ID
      </button>
      <button
        onClick={() => setLang("en")}
        className={cn(
          "rounded-full px-2.5 py-1 transition-colors",
          lang === "en" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"
        )}
        aria-pressed={lang === "en"}
      >
        EN
      </button>
    </div>
  );
}