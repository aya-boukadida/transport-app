import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useHydrated } from "@tanstack/react-router";
import { currentLanguage } from "./locale";
import { dictionaryFor } from "./dictionary";
import type { Dictionary } from "./en";
export type { Dictionary } from "./en";
export function useT(): Dictionary {
  const hydrated = useHydrated();
  useTranslation();
  const language = hydrated ? currentLanguage() : "en";
  return useMemo(() => dictionaryFor(language), [language]);
}
