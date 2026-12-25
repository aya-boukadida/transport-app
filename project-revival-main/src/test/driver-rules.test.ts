import { describe, expect, it } from "vitest";
import { ApiError } from '@/lib/api';
import type { Passager } from '@/lib/api';
import type { Horaire } from "@/lib/api";
import { newPassengers, scanOutcome, shareIssue, tripsFromTimetable, vehiclesOf } from "@/lib/yalla/driver";

const p = (id: number): Passager => ({ reservation_id: id, numero_place: id, nom: "A", prenom: "B", telephone: "", embarque: false });
const scan = (horaire_id: number, valide = true) => ({ valide, passager: "Sami", horaire_id, numero_place: 7, date_scan: "2026-12-11T08:00:00.000Z" });
const NOW = Date.parse("2026-12-11T12:00:00Z");
const trip = (id: number, vehicule_id: number, date_depart: string, statut = "planifie"): Horaire => ({
  id, ligne_id: 1, vehicule_id, date_depart, date_arrivee: new Date(Date.parse(date_depart) + 7_200_000).toISOString(), places_libres: 6, statut,
  ligne: "TUN-SOU-LOU", type: "louage", tarif: "11.800", depart: "Tunis", arrivee: "Sousse",
});

describe("driver rules", () => {
  it("reports no new passengers on the first poll", () =>{  expect(newPassengers(undefined, [p(1)])).toEqual([]); });
  it("reports bookings that appeared since the last poll", () =>{  expect(newPassengers([p(1)], [p(1), p(2)]).map((x) => x.reservation_id)).toEqual([2]); });
  it("shows a valid ticket with name and seat", () =>{ 
    expect(scanOutcome(scan(12), null, 12)).toEqual({ kind: "valid", passager: "Sami", seat: 7, at: "2026-12-11T08:00:00.000Z" }); });
  it("refuses a ticket for another trip", () =>{ 
    expect(scanOutcome(scan(13), null, 12)).toEqual({ kind: "notValid", reason: "wrongTrip" }); });
  it("maps 404 to an invalid ticket", () =>{  expect(scanOutcome(null, new ApiError(404))).toEqual({ kind: "notValid", reason: "invalid" }); });
  it("maps 409 to a ticket that cannot be used", () =>{  expect(scanOutcome(null, new ApiError(409))).toEqual({ kind: "notValid", reason: "notAccepted" }); });
  it("keeps network errors apart from invalid tickets", () =>{  expect(scanOutcome(null, new ApiError(0))).toEqual({ kind: "error" }); });
  it("refuses a 200 answer whose valide is false", () => { expect(scanOutcome(scan(12, false), null, 12)).toEqual({ kind: "notValid", reason: "notAccepted" }); });
  it("maps a 403 on position sharing to 'not assigned to you'", () => { expect(shareIssue(new ApiError(403))).toBe("notAssigned"); });
  it("treats other position failures as retryable", () => {
    expect(shareIssue(new ApiError(500))).toBe("send");
    expect(shareIssue(new Error("offline"))).toBe("send");
  });
  it("falls back to the public timetable: upcoming trips only, soonest first, no booking count", () => {
    const list = [
      trip(1, 3, "2026-12-12T08:00:00Z"),
      trip(2, 3, "2026-12-11T15:00:00Z"),
      trip(3, 3, "2026-12-11T16:00:00Z", "annule"),
      trip(4, 3, "2026-12-11T17:00:00Z", "termine"),
      trip(5, 4, "2026-12-11T11:00:00Z", "en_cours"),
      trip(6, 4, "2026-12-10T08:00:00Z"),
    ];
    const result = tripsFromTimetable(list, NOW);
    expect(result.map((x) => x.id)).toEqual([5, 2, 1]);
    expect(result.every((x) => x.reservations_confirmees === null)).toBe(true);
  });
  it("lists each vehicle once with its soonest trip", () => {
    const trips = tripsFromTimetable([trip(1, 3, "2026-12-12T08:00:00Z"), trip(2, 4, "2026-12-11T15:00:00Z"), trip(3, 3, "2026-12-11T18:00:00Z")], NOW);
    expect(vehiclesOf(trips).map((v) => [v.id, v.trip.id])).toEqual([[4, 2], [3, 3]]);
  });
});
