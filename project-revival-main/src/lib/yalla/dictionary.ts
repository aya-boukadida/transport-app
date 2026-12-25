import resource from "@/locales/en.json";
import argumentsByKey from "./text-arguments.json";
import { i18n, type Language } from "./locale";
import { formatPrice, stationName } from "./format";
import type { Dictionary } from "./en";

/** Stable dictionaries keep polling/map effects from restarting on unrelated renders. */
const cache = new Map<Language, Dictionary>();
/** The built tree mirrors en.json, so having every top-level section means it is a Dictionary. */
function isDictionary(value: unknown): value is Dictionary {
  return typeof value === "object" && value !== null && Object.keys(resource).every((key) => key in value);
}
export function dictionaryFor(language: Language): Dictionary {
  const cached = cache.get(language);
  if (cached) return cached;
  const translate = i18n.getFixedT(language);
  const argumentsMap: Record<string, string[]> = argumentsByKey;
  const plurals = new Intl.PluralRules(language);
  function build(value: unknown, path: string): unknown {
    const names = argumentsMap[path];
    if (names) {
      return (...args: (string | number)[]) => {
        const options: Record<string, string | number> = {};
        names.forEach((name, index) => {
          const arg = args[index] ?? "";
          options[name] = name === "from" || name === "to" ? stationName(String(arg), language)
            : name === "price" || name === "tarif" ? formatPrice(arg, language) : arg;
        });
        const amount = args.find((arg) => typeof arg === "number");
        const pluralKey = amount === undefined ? path : `${path}_${plurals.select(amount)}`;
        return translate(i18n.exists(pluralKey, { lng: language }) ? pluralKey : path, options);
      };
    }
    if (Array.isArray(value)) return translate(path, { returnObjects: true });
    if (value !== null && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, build(child, path ? `${path}.${key}` : key)]));
    return translate(path);
  }
  const result = build(resource, "");
  if (!isDictionary(result)) throw new Error("Translation dictionary is incomplete");
  cache.set(language, result);
  return result;
}
