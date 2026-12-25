import { ApiError } from "@/lib/api-error";
import type { DriverHoraire, Horaire, Passager, ScanResponse } from "@/lib/api-schemas";

// How many of the soonest trips are polled for new passengers (GET /horaires can list every vehicle).
export const LIVE_TRIPS_MAX = 5;

// Reservations present now but not in the previous poll. First poll (no previous) reports none.
export function newPassengers(previous: Array<Passager> | undefined, current: Array<Passager>): Array<Passager> {
  if (!previous) {return [];}
  const known = new Set(previous.map((p) => p.reservation_id));
  return current.filter((p) => !known.has(p.reservation_id));
}

// Fallback for the driver pages while GET /chauffeur/horaires is not in the contract: the public
// timetable, minus cancelled and finished trips, soonest first. The booking count is unknown.
export function tripsFromTimetable(list: Array<Horaire>, now: number): Array<DriverHoraire> {
  return list
    .filter((trip) => (trip.statut === "planifie" || trip.statut === "en_cours") && new Date(trip.date_arrivee).getTime() > now)
    .toSorted((a, b) => a.date_depart.localeCompare(b.date_depart))
    .map((trip) => ({ ...trip, reservations_confirmees: null }));
}

export type ScanReason = "invalid" | "notAccepted" | "wrongTrip";
export type ScanOutcome =
  | { kind: "valid"; passager: string; seat: number; at: string }
  | { kind: "notValid"; reason: ScanReason }
  | { kind: "error" };

// POST /billets/scan: 200 = { valide, passager, horaire_id, numero_place, date_scan };
// 404 = unknown ticket; 409 = used, or reservation/trip not valid (the server does not say which).
export function scanOutcome(result: ScanResponse | null, error: ApiError | Error | null, expectedTrip?: number): ScanOutcome {
  if (result) {
    if (!result.valide) {return { kind: "notValid", reason: "notAccepted" };}
    if (expectedTrip !== undefined && result.horaire_id !== expectedTrip) {return { kind: "notValid", reason: "wrongTrip" };}
    return { kind: "valid", passager: result.passager, seat: result.numero_place, at: result.date_scan };
  }
  const status = error instanceof ApiError ? error.status : 0;
  if (status === 404) {return { kind: "notValid", reason: "invalid" };}
  if (status === 409) {return { kind: "notValid", reason: "notAccepted" };}
  return { kind: "error" };
}

export type ShareIssue = "permission" | "signal" | "https" | "send" | "notAssigned";
// POST /positions: 403 means the vehicle is not assigned to this driver; anything else is retried.
export function shareIssue(error: unknown): ShareIssue {
  return error instanceof ApiError && error.status === 403 ? "notAssigned" : "send";
}

export interface DriverVehicle { id: number; ligne: string; trip: DriverHoraire }
// One entry per vehicle, in trip order, each with its soonest trip.
export function vehiclesOf(trips: Array<DriverHoraire>): Array<DriverVehicle> {
  const seen = new Map<number, DriverVehicle>();
  for (const trip of trips) {
    if (!seen.has(trip.vehicule_id)) {seen.set(trip.vehicule_id, { id: trip.vehicule_id, ligne: trip.ligne, trip });}
  }
  return [...seen.values()];
}
