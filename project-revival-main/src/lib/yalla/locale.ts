import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import en from "@/locales/en.json";
import fr from "@/locales/fr.json";
import ar from "@/locales/ar.json";

export const LANGUAGES = ["en", "fr", "ar"] as const;
export type Language = (typeof LANGUAGES)[number];
export const LANGUAGE_KEY = "yalla.language";
export function supportedLanguage(value: string | null | undefined): Language | undefined {
  const base = value?.toLowerCase().split(/[-_]/)[0];
  return LANGUAGES.find((language) => language === base);
}
export function resolveLanguage(saved: string | null, browser: readonly string[]): Language {
  return supportedLanguage(saved) ?? browser.map(supportedLanguage).find((language) => language !== undefined) ?? "en";
}
export const i18n = createInstance();
void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, fr: { translation: fr }, ar: { translation: ar } },
  lng: "en", fallbackLng: "en", supportedLngs: [...LANGUAGES], initAsync: false,
  interpolation: { escapeValue: false }, react: { useSuspense: false },
});
export function currentLanguage(): Language { return supportedLanguage(i18n.resolvedLanguage) ?? "en"; }
export function pageHead(page: "home" | "auth" | "book" | "pay" | "where" | "tickets" | "payments" | "profile") {
  const title = i18n.t(page === "home" ? "meta.title" : `meta.${page}Title`);
  const description = i18n.t(page === "home" ? "meta.description" : `meta.${page}Description`);
  return { meta: [
    { title }, { name: "description", content: description },
    { property: "og:title", content: title }, { property: "og:description", content: description },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] };
}
