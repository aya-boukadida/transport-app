import { describe, expect, it, afterEach } from "vitest";
import { currentLanguage, i18n, resolveLanguage } from "@/lib/yalla/locale";
import { formatPrice, formatTime, stationName, tunisDayKey } from "@/lib/yalla/format";
import { dictionaryFor } from "@/lib/yalla/dictionary";
import enJson from "@/locales/en.json";
import frJson from "@/locales/fr.json";
import arJson from "@/locales/ar.json";
function keysOf(value: unknown, path: string): Array<string> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {return [path];}
  return Object.entries(value).flatMap(([key, child]) => keysOf(child, `${path}.${key}`));
}
afterEach(async () => { await i18n.changeLanguage("en"); });
describe("language preferences", () => {
  it("saved language takes priority over browser language", () => expect(resolveLanguage("ar", ["fr-FR"])).toBe("ar"));
  it("defaults to a supported browser language and falls back to English", () => {
    expect(resolveLanguage(null, ["fr-FR"])).toBe("fr");
    expect(resolveLanguage(null, ["ar-TN"])).toBe("ar");
    expect(resolveLanguage(null, ["de-DE", "fr-TN"])).toBe("fr");
    expect(resolveLanguage(null, ["de-DE"])).toBe("en");
  });
});
describe("localized Tunisia display", () => {
  it("uses Africa/Tunis and 24-hour time in every language", () => {
    expect(formatTime("2026-12-04T23:05:00Z", "en")).toBe("00:05");
    expect(formatTime("2026-12-04T23:05:00Z", "fr")).toBe("00:05");
    expect(formatTime("2026-12-04T23:05:00Z", "ar")).toBe("٠٠:٠٥");
    expect(tunisDayKey("2026-12-04T23:05:00Z")).toBe("2026-12-05");
  });
  it("formats TND with exactly three decimal places", () => {
    expect(formatPrice("9.5", "en")).toBe("TND\u00a09.500");
    expect(formatPrice("9.5", "fr")).toContain("9,500");
    expect(formatPrice("9.5", "ar")).toContain("٩٫٥٠٠");
  });
  it("translates station display only without modifying the API name", async () => {
    const stations = ["Tunis", "Sousse", "Sfax", "Bizerte", "Monastir", "Gabès"];
    await i18n.changeLanguage("ar");
    expect(currentLanguage()).toBe("ar");
    expect(stations.map((s) => stationName(s))).toEqual(["تونس", "سوسة", "صفاقس", "بنزرت", "المنستير", "قابس"]);
    expect(stations).toEqual(["Tunis", "Sousse", "Sfax", "Bizerte", "Monastir", "Gabès"]);
    expect(stationName("Unknown station")).toBe("Unknown station");
  });
});
describe("prices inside sentences", () => {
  it("shows the formatted price on trip cards and the pay button in every language", () => {
    for (const language of ["en", "fr", "ar"] as const) {
      const t = dictionaryFor(language);
      expect(t.passenger.price("9.5")).toBe(formatPrice("9.5", language));
      expect(t.passenger.pay("9.5")).toContain(formatPrice("9.5", language));
      expect(t.passenger.pay("9.5")).not.toContain("{{");
    }
  });
});
describe("locale files", () => {
  it("have exactly the same keys in English, French and Arabic", () => {
    const expected = keysOf(enJson, "").toSorted();
    expect(expected).toContain(".admin.staff.tempWarning");
    for (const other of [frJson, arJson]) {expect(keysOf(other, "").toSorted()).toEqual(expected);}
  });
});
