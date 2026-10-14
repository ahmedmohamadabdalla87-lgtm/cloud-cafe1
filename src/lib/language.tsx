import React, { createContext, useContext, useEffect, useState } from "react";

export type Language = "ar" | "en";

interface LanguageContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  dir: "rtl" | "ltr";
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>("ar");

  useEffect(() => {
    const saved = (localStorage.getItem("cloud-lang") as Language) || "ar";
    setLangState(saved);
    applyLanguage(saved);
  }, []);

  function applyLanguage(l: Language) {
    document.documentElement.lang = l;
    document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
  }

  function setLang(l: Language) {
    setLangState(l);
    localStorage.setItem("cloud-lang", l);
    applyLanguage(l);
  }

  function toggleLang() {
    const next = lang === "ar" ? "en" : "ar";
    setLang(next);
  }

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, dir: lang === "ar" ? "rtl" : "ltr" }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
