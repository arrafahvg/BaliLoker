"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { Lang } from "@/types";
import { translations, type Dict } from "./translations";

interface LanguageContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** Translate a key â€” DB overrides (public_content translations) win, then static dict. */
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({ lang: "id", setLang: () => {}, t: (k) => k });

/**
 * The language cookie is the single source of truth and is shared with the
 * server: `web/app/layout.tsx` reads it via `next/headers` and passes it back
 * as `initialLang`, so the first client render always matches the server HTML
 * (no hydration mismatch). `overrides` carries admin-edited translations (Â§38)
 * from the server (via Providers) and is also identical on server+client RSC.
 */
function readLangCookie(): Lang | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|; )balikerja_lang=(id|en)(?:;|$)/);
  return match ? (match[1] as Lang) : null;
}

export function LanguageProvider({
  children,
  initialLang = "id",
  overrides = {},
}: {
  children: React.ReactNode;
  initialLang?: Lang;
  overrides?: Partial<Record<Lang, Dict>>;
}) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    // First visit with no cookie yet: detect from the browser locale.
    // Deferred to a macrotask so it can never race the hydration of
    // suspended <Suspense> boundaries (which caused hydration mismatches).
    const timer = setTimeout(() => {
      if (!readLangCookie()) {
        const nav = (navigator.language || "id").toLowerCase();
        setLangState(nav.startsWith("en") ? "en" : "id");
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.cookie = `balikerja_lang=${lang};path=/;max-age=31536000;samesite=lax`;
  }, [lang]);

  const setLang = (l: Lang) => {
    document.documentElement.lang = l;
    document.cookie = `balikerja_lang=${l};path=/;max-age=31536000;samesite=lax`;
    setLangState(l);
  };
  const overrideDict = overrides?.[lang] ?? {};
  const t = (key: string): string =>
    overrideDict[key] ?? translations[lang]?.[key] ?? translations.id[key] ?? key;

  return <LanguageContext.Provider value={{ lang, setLang, t }}>{children}</LanguageContext.Provider>;
}

export function useLang() {
  return useContext(LanguageContext);
}
