import { z } from "zod";

// URL search values: anything malformed is dropped instead of failing the page.
export const optionalId = z
  .unknown()
  .transform((value): number | undefined => {
    const n = Number(value);
    return Number.isInteger(n) && n > 0 ? n : undefined;
  })
  .optional();
export const optionalText = z
  .unknown()
  .transform((value): string | undefined => {
    const parsed = z.string().safeParse(value);
    return parsed.success ? parsed.data : undefined;
  })
  .optional();
export const optionalFlag = z.unknown().transform((value): true | undefined => (value === true || value === "true" ? true : undefined)).optional();
export const optionalMode = z.unknown().transform((value): "signup" | "login" | undefined => (value === "signup" || value === "login" ? value : undefined)).optional();
export const optionalExpired = z.unknown().transform((value): 1 | undefined => (value === 1 || value === "1" ? 1 : undefined)).optional();
