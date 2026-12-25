import english from "@/locales/en.json";
import french from "@/locales/fr.json";
import { dictionaryFor } from "./dictionary";
import type { Dictionary } from "./en";
// A missing resource key fails compilation; runtime keys are also checked by tests.
const resource: typeof english = french;
export const fr: Dictionary = dictionaryFor("fr");
export { resource as frResource };
