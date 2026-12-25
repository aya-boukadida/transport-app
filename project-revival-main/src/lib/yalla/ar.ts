import english from "@/locales/en.json";
import arabic from "@/locales/ar.json";
import { dictionaryFor } from "./dictionary";
import type { Dictionary } from "./en";
const resource: typeof english = arabic;
export const ar: Dictionary = dictionaryFor("ar");
export { resource as arResource };
