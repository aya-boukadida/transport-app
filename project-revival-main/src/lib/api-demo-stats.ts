// Demo-mode figures in the shape of GET /admin/statistiques, built from the demo timetable. No network calls here.
import type { Horaire, Ligne } from "./api-schemas";
import { TRIP_STATUSES } from "./yalla/stats";
import type { StatsInput, TripStatus } from "./yalla/stats";

// A planned demo trip counts as under way or finished once its times have passed.
function statusOf(trip: Horaire, now: number): TripStatus {
  const known = TRIP_STATUSES.find((s) => s === trip.statut) ?? "planifie";
  if (known !== "planifie") {return known;}
  if (new Date(trip.date_arrivee).getTime() <= now) {return "termine";}
  return new Date(trip.date_depart).getTime() <= now ? "en_cours" : "planifie";
}

export function demoStats(trips: ReadonlyArray<Horaire>, lines: ReadonlyArray<Ligne>, now: number): StatsInput {
  const counts = new Map<TripStatus, number>();
  const perLineTrips = new Map<number, number>();
  for (const trip of trips) {
    const status = statusOf(trip, now);
    counts.set(status, (counts.get(status) ?? 0) + 1);
    perLineTrips.set(trip.ligne_id, (perLineTrips.get(trip.ligne_id) ?? 0) + 1);
  }
  let confirmees = 0;
  let annulees = 0;
  const par_ligne = lines.map((line) => {
    const trajets = perLineTrips.get(line.id) ?? 0;
    const confirmed = trajets * (6 + ((line.id * 7) % 9));
    const cancelled = Math.round(confirmed * (0.04 + (line.id % 9) / 100));
    confirmees += confirmed;
    annulees += cancelled;
    return { code: line.code, trajets, confirmees: confirmed, annulees: cancelled };
  });
  const total = confirmees + annulees;
  return {
    reservations: { total, confirmees, annulees, taux_annulation: total > 0 ? Math.round((annulees / total) * 1000) / 10 : 0 },
    trajets: TRIP_STATUSES.map((statut) => ({ statut, nombre: counts.get(statut) ?? 0 })),
    par_ligne,
  };
}
