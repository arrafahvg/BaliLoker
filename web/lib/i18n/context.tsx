"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { Lang } from "@/types";
import { translations } from "./translations";

interface LanguageContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({ lang: "id", setLang: () => {}, t: (k) => k });

function detectInitial(): Lang {
  if (typeof window === "undefined") return "id";
  const saved = localStorage.getItem("balikerja_lang");
  if (saved === "id" || saved === "en") return saved as Lang;
  const nav = (navigator.language || "id").toLowerCase();
  if (nav.startsWith("en")) return "en";
  return "id";
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("id");

  useEffect(() => {
    setLangState(detectInitial());
  }, []);

  useEffect(() => {
    localStorage.setItem("balikerja_lang", lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = (l: Lang) => setLangState(l);
  const t = (key: string): string => translations[lang]?.[key] ?? translations.id[key] ?? key;

  return <LanguageContext.Provider value={{ lang, setLang, t }}>{children}</LanguageContext.Provider>;
}

export function useLang() {
  return useContext(LanguageContext);
}