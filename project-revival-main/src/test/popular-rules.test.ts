import { describe, expect, it } from "vitest";
import { POPULAR_ROUTES, routeSummary, stationFor } from "@/lib/yalla/popular";
import type { Horaire } from "@/lib/api";
describe("popular route data", () => {
  it("includes the six requested routes", () => expect(POPULAR_ROUTES).toEqual([
    ["Tunis", "Sousse"], ["Tunis", "Sfax"], ["Tunis", "Bizerte"], ["Sousse", "Monastir"], ["Sousse", "Sfax"], ["Sfax", "Gabes"],
  ]));
  it("matches Gabes to the API's accented station name without assuming IDs", () => expect(stationFor([{ id: 88, nom: "Gabès", ville: "Gabès" }], "Gabes")?.id).toBe(88));
  it("uses the lowest API fare and only available transport types", () => {
    const trip: Horaire = { id: 1, ligne_id: 1, vehicule_id: 1, date_depart: "2026-12-05T08:00:00Z", date_arrivee: "2026-12-05T10:00:00Z", places_libres: 8, statut: "planifie", ligne: "TUN-SOU-BUS", type: "bus", tarif: "10.200", depart: "Tunis", arrivee: "Sousse" };
    expect(routeSummary([trip, { ...trip, id: 2, type: "train", tarif: "9.500" }, { ...trip, id: 3, type: "louage", tarif: "1.000", statut: "annule" }], Date.parse("2026-12-04"))).toEqual({ price: "9.500", types: ["train", "bus"] });
    expect(routeSummary([], Date.parse("2026-12-04"))).toEqual({ price: undefined, types: [] });
  });
});