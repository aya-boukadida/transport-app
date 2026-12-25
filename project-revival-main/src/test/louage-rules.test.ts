import { describe, expect, it } from "vitest";
import type { DriverHoraire, Louage } from "@/lib/api";
import { clampFreeSeats, filterLouages, isStale, LOUAGE_POLL_MS, LOUAGE_REFRESH_MS, seatTone, secondsSince, spreadLouages, vehicleCapacity } from "@/lib/yalla/louage";

const louage = (id: number, depart: string, arrivee: string, places_libres = 4): Louage => ({
  vehicule_id: id, immatriculation: `${id} TU 1000`, ligne: `${depart}-${arrivee}`, depart, arrivee,
  tarif: "11.800", latitude: 36.8, longitude: 10.18, places_libres, horodatage: "2026-12-06T14:00:00.000Z",
});

const trip = (places_libres: number, reservations_confirmees: number): DriverHoraire => ({
  id: 1, ligne_id: 1, vehicule_id: 1, date_depart: "2026-12-07T08:00:00.000Z", date_arrivee: "2026-12-07T10:00:00.000Z",
  places_libres, statut: "planifie", ligne: "TUN-SOU-LOU", type: "louage", tarif: "11.800", depart: "Tunis", arrivee: "Sousse",
  reservations_confirmees,
});

describe("louage rules", () => {
  it("shows every louage by default, including full ones", () => {
    expect(filterLouages([louage(1, "Tunis", "Sousse"), louage(2, "Sousse", "Sfax", 0)])).toHaveLength(2);
  });
  it("filters both ends of the route on the client", () => {
    const list = [louage(1, "Tunis", "Sousse"), louage(2, "Tunis", "Sfax"), louage(3, "Sousse", "Tunis")];
    expect(filterLouages(list, "Tunis", "Sousse").map((item) => item.vehicule_id)).toEqual([1]);
  });
  it("polls positions every 10 seconds", () => {
    expect(LOUAGE_POLL_MS).toBe(10_000);
    expect(LOUAGE_REFRESH_MS).toBe(30_000);
  });
  it("shows whole elapsed seconds and never a negative age", () => {
    expect(secondsSince("2026-12-06T14:00:00.000Z", Date.parse("2026-12-06T14:00:12.900Z"))).toBe(12);
    expect(secondsSince("2026-12-06T14:00:10.000Z", Date.parse("2026-12-06T14:00:00.000Z"))).toBe(0);
  });
  it("uses green for 3+ seats, orange for 1–2, and grey when full", () => {
    expect(seatTone(3)).toBe("many");
    expect(seatTone(2)).toBe("few");
    expect(seatTone(1)).toBe("few");
    expect(seatTone(0)).toBe("full");
  });
  it("marks only positions older than two minutes as stale", () => {
    const now = Date.parse("2026-12-06T14:03:00.000Z");
    expect(isStale("2026-12-06T14:01:00.000Z", now)).toBe(false);
    expect(isStale("2026-12-06T14:00:59.000Z", now)).toBe(true);
  });
  it("nudges overlapping markers apart without moving isolated ones", () => {
    const isolated = { ...louage(3, "Sousse", "Sfax"), longitude: 10.8 };
    const positioned = spreadLouages([louage(1, "Tunis", "Sousse"), louage(2, "Tunis", "Sousse"), isolated]);
    expect(positioned[0]?.longitude).not.toBe(positioned[1]?.longitude);
    expect(positioned[2]).toMatchObject({ latitude: 36.8, longitude: 10.8 });
  });
  it("derives the vehicle capacity from free and confirmed seats", () => {
    expect(vehicleCapacity(trip(5, 3))).toBe(8);
    expect(vehicleCapacity()).toBe(0);
  });
  it("keeps free seats between zero and the vehicle capacity", () => {
    expect(clampFreeSeats(-1, 8)).toBe(0);
    expect(clampFreeSeats(9, 8)).toBe(8);
    expect(clampFreeSeats(4, 8)).toBe(4);
  });
});
