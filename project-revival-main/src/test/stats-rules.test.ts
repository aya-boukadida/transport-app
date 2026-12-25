import { describe, expect, it } from "vitest";
import { isEmpty, statusRows, summarize, toCsv } from "@/lib/yalla/stats";
import { demoStats } from "@/lib/api-demo-stats";

const input = {
  reservations: { total: 200, confirmees: 160, annulees: 40, taux_annulation: 0.2 },
  trajets: [{ statut: "termine", nombre: 5 }, { statut: "planifie", nombre: 12 }, { statut: "inconnu", nombre: 9 }],
  par_ligne: [
    { code: "TUN-SOU-BUS", trajets: 10, confirmees: 90, annulees: 10 },
    { code: "TUN-SFA-TRA", trajets: 7, confirmees: 70, annulees: 30 },
  ],
};
const none = { reservations: { total: 0, confirmees: 0, annulees: 0 }, trajets: [], par_ligne: [] };

describe("admin stats rules", () => {
  it("shows total, confirmed and cancelled as sent", () => { expect(summarize(input)).toMatchObject({ total: 200, confirmed: 160, cancelled: 40 }); });
  it("cancellation rate is cancelled over all bookings, in percent", () => { expect(summarize(input).cancellationRate).toBe(20); });
  it("no bookings gives 0 %, not NaN", () => { expect(summarize(none).cancellationRate).toBe(0); });
  it("trips by status always lists the four statuses in order", () => {
    expect(statusRows(input)).toEqual([{ status: "planifie", count: 12 }, { status: "en_cours", count: 0 }, { status: "termine", count: 5 }, { status: "annule", count: 0 }]);
  });
  it("is empty only when there are no bookings, trips or lines", () => {
    expect(isEmpty(none)).toBe(true);
    expect(isEmpty(input)).toBe(false);
  });
  it("CSV has a header and one row per line", () => { expect(toCsv(["a", "b,c"], input.par_ligne)).toBe('a,"b,c"\nTUN-SOU-BUS,10,90,10\nTUN-SFA-TRA,7,70,30\n'); });
  it("demo figures add up", () => {
    const trip = { id: 1, ligne_id: 1, vehicule_id: 1, date_depart: "2026-12-01T08:00:00Z", date_arrivee: "2026-12-01T10:00:00Z", places_libres: 0, statut: "planifie", ligne: "A", type: "bus" as const, tarif: "5.000", depart: "Tunis", arrivee: "Sousse" };
    const line = { id: 1, code: "A", station_depart_id: 1, station_arrivee_id: 2, type: "bus" as const, tarif: "5.000" };
    const demo = demoStats([trip, { ...trip, id: 2, statut: "annule" }], [line], new Date("2026-12-01T09:00:00Z").getTime());
    expect(statusRows(demo).map((r) => r.count)).toEqual([0, 1, 0, 1]);
    expect(demo.reservations.total).toBe(demo.reservations.confirmees + demo.reservations.annulees);
    expect(demo.par_ligne[0]?.trajets).toBe(2);
  });
});
