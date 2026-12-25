// The signed-in session lives in sessionStorage only.
import { sessionSchema, type Session } from "./api-schemas";

const SESSION_KEY = "yalla.session";

export function getSession(): Session | null {
  if (typeof window === "undefined") {return null;}
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (raw === null) {return null;}
    const parsed = sessionSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
export function setSession(session: Session): void {
  window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}
export function clearSession(): void {
  window.sessionStorage.removeItem(SESSION_KEY);
}
