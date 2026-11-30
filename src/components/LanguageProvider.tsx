"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { LANG_STORAGE_KEY, TRANSLATIONS, type Locale } from "@/lib/i18n";

interface LanguageContextValue {
  lang: Locale;
  dir: "rtl" | "ltr";
  isRtl: boolean;
  t: (typeof TRANSLATIONS)[Locale];
  setLang: (lang: Locale) => void;
  toggleLang: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: "ar",
  dir: "rtl",
  isRtl: true,
  t: TRANSLATIONS.ar,
  setLang: () => {},
  toggleLang: () => {},
});

function applyDocumentLocale(next: Locale) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = next;
  document.documentElement.dir = next === "ar" ? "rtl" : "ltr";
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Locale>("ar");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
      const resolved: Locale = saved === "en" || saved === "ar" ? saved : "ar";
      setLangState(resolved);
      applyDocumentLocale(resolved);
    } catch {
      applyDocumentLocale("ar");
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key !== LANG_STORAGE_KEY) return;
      const next: Locale = event.newValue === "en" ? "en" : "ar";
      setLangState(next);
      applyDocumentLocale(next);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const setLang = (next: Locale) => {
    setLangState(next);
    applyDocumentLocale(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const toggleLang = () => {
    setLang(lang === "ar" ? "en" : "ar");
  };

  const dir = lang === "ar" ? "rtl" : "ltr";

  return (
    <LanguageContext.Provider
      value={{
        lang,
        dir,
        isRtl: lang === "ar",
        t: TRANSLATIONS[lang],
        setLang,
        toggleLang,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
