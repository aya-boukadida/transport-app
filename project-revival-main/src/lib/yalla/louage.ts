import type { DriverHoraire, Louage } from "@/lib/api";

export const LOUAGE_POLL_MS = 10_000;
// The passenger map asks for fresh louages every 30 seconds.
export const LOUAGE_REFRESH_MS = 30_000;
export const LOUAGE_STALE_SECONDS = 120;
export interface MapFocus { id: number; version: number }
export interface PositionedLouage { louage: Louage; latitude: number; longitude: number }
export type SeatTone = "many" | "few" | "full";

export function filterLouages(list: Array<Louage>, from = "", to = ""): Array<Louage> {
  return list.filter((louage) => (from === "" || louage.depart === from) && (to === "" || louage.arrivee === to));
}

export function secondsSince(horodatage: string, now = Date.now()): number {
  const timestamp = new Date(horodatage).getTime();
  if (Number.isNaN(timestamp)) {return 0;}
  return Math.max(0, Math.floor((now - timestamp) / 1000));
}

export function isStale(horodatage: string, now = Date.now()): boolean {
  return secondsSince(horodatage, now) > LOUAGE_STALE_SECONDS;
}

export function seatTone(seats: number): SeatTone {
  if (seats === 0) {return "full";}
  return seats < 3 ? "few" : "many";
}

// Fans out vehicles at nearly identical coordinates so every marker remains tappable.
export function spreadLouages(list: Array<Louage>): Array<PositionedLouage> {
  const groups: Array<Array<Louage>> = [];
  for (const louage of list) {
    const group = groups.find((items) => {
      const first = items[0];
      return first !== undefined && Math.abs(first.latitude - louage.latitude) < 0.003 && Math.abs(first.longitude - louage.longitude) < 0.003;
    });
    if (group === undefined) {groups.push([louage]);}
    else {group.push(louage);}
  }
  return groups.flatMap((group) => group.map((louage, index) => {
    if (group.length === 1) {return { louage, latitude: louage.latitude, longitude: louage.longitude};}
    const angle = (index / group.length) * Math.PI * 2;
    return {
      louage,
      latitude: louage.latitude + Math.sin(angle) * 0.0025,
      longitude: louage.longitude + Math.cos(angle) * 0.0025,
    };
  }));
}

// The driver timetable has no separate capacity field: free + confirmed seats gives it.
// Without a booking count (GET /horaires fallback) the free seats are the only known bound.
export function vehicleCapacity(trip?: DriverHoraire): number {
  if (trip === undefined) {return 0;}
  return Math.max(0, trip.places_libres + (trip.reservations_confirmees ?? 0));
}

export function clampFreeSeats(value: number, capacity: number): number {
  return Math.min(Math.max(0, value), Math.max(0, capacity));
}
