import { useTranslation } from "react-i18next";
import { useHydrated } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { currentLanguage, i18n, LANGUAGES, LANGUAGE_KEY, type Language } from "@/lib/yalla/locale";
async function select(language: Language) {
  try { localStorage.setItem(LANGUAGE_KEY, language); } catch { /* Storage may be disabled. */ }
  await i18n.changeLanguage(language);
}
export function LanguageSwitcher() {
  const hydrated = useHydrated();
  const selected = hydrated ? currentLanguage() : "en";
  const { t } = useTranslation(undefined, { lng: selected });
  return <div role="group" aria-label={t("common.language")} dir="ltr" className="inline-flex shrink-0 gap-0.5 rounded-full border-2 border-road bg-card p-0.5">
    {LANGUAGES.map((language) => <Button key={language} type="button" size="sm" variant={selected === language ? "default" : "ghost"} aria-pressed={selected === language} lang={language} onClick={() => void select(language)} className="h-9 min-w-10 rounded-full px-2 text-xs">{t(`languages.${language}`)}</Button>)}
  </div>;
}
