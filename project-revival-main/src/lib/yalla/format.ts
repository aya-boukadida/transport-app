import { currentLanguage, i18n, type Language } from "./locale";
const TZ = "Africa/Tunis";
const LOCALES: Record<Language, string> = { en: "en-GB", fr: "fr-TN", ar: "ar-TN-u-nu-arab" };
/** Machine dates remain language-independent, in Tunisia time. */
export function tunisDayKey(value: Date | number | string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value));
}
export function formatDay(value: string, language = currentLanguage()) {
  return new Intl.DateTimeFormat(LOCALES[language], { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }).format(new Date(value));
}
/** A day ("YYYY-MM-DD") or an instant, shown as a full date in Tunisia time. */
export function formatDate(value: string, language = currentLanguage()) {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00+01:00` : value);
  return new Intl.DateTimeFormat(LOCALES[language], { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }).format(date);
}
export function formatTime(value: string, language = currentLanguage()) {
  return new Intl.DateTimeFormat(LOCALES[language], { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value));
}
export function formatPrice(value: string | number, language = currentLanguage()) {
  return new Intl.NumberFormat(LOCALES[language], { style: "currency", currency: "TND", minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(Number(value));
}
export function formatNumber(value: number, language = currentLanguage()) { return new Intl.NumberFormat(LOCALES[language]).format(value); }
export function stationName(value: string, language: Language = currentLanguage()) {
  const key = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  return i18n.exists(`stations.${key}`, { lng: language }) ? i18n.t(`stations.${key}`, { lng: language }) : value;
}
export function tunisDayRange(day: string) {
  const start = new Date(`${day}T00:00:00+01:00`);
  return { from: start.toISOString(), to: new Date(start.getTime() + 86_400_000).toISOString() };
}
/** ISO instant -> "YYYY-MM-DDTHH:mm" in Tunisia time (UTC+1, no DST), for datetime-local inputs. */
export function toTunisInput(value: string) {
  return new Date(new Date(value).getTime() + 3_600_000).toISOString().slice(0, 16);
}
/** datetime-local value in Tunisia time -> ISO date with the +01:00 offset, as the API expects. */
export function tunisIso(value: string) {
  return `${value}:00+01:00`;
}
