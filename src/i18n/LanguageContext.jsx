import React, { createContext, useContext, useEffect, useState } from "react";
import { translations } from "./translations";

const LanguageContext = createContext({ lang: "id", setLang: () => {}, t: (k) => k });

function detectInitial() {
  if (typeof window === "undefined") return "id";
  const saved = localStorage.getItem("balikerja_lang");
  if (saved === "id" || saved === "en") return saved;
  const nav = (navigator.language || "id").toLowerCase();
  if (nav.startsWith("en")) return "en";
  return "id";
}

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState("id");

  useEffect(() => {
    setLangState(detectInitial());
  }, []);

  useEffect(() => {
    localStorage.setItem("balikerja_lang", lang);
    document.documentElement.lang = lang === "en" ? "en" : "id";
  }, [lang]);

  const setLang = (l) => setLangState(l);
  const t = (key) => translations[lang]?.[key] ?? translations.id[key] ?? key;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  return useContext(LanguageContext);
}