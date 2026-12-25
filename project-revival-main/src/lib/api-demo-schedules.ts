// Demo-mode timetable, in the shapes of GET/POST/PUT/DELETE /horaires. No network calls here.
import { ApiError } from "./api-error";
import { horaireStatutSchema } from "./api-schemas";
import type { AdminHoraireInput, Horaire, HoraireUpdate, Ligne, Vehicule } from "./api-schemas";
import { hasErrors, validateSchedule, validateScheduleTimes } from "./yalla/admin";

export interface ScheduleDeps {
  /** The demo timetable itself: this module adds, changes and removes its entries. */
  trips: () => Array<Horaire>;
  lines: () => ReadonlyArray<Ligne>;
  vehicles: () => ReadonlyArray<Vehicule>;
  /** True when the trip holds at least one booking. */
  hasBookings: (trip: Horaire) => boolean;
  /** Fills in places_libres. */
  withFree: (trip: Horaire) => Horaire;
  /** Told about each trip the admin creates, which starts without bookings. */
  created?: (id: number) => void;
  /** Throws when nobody is signed in. */
  guard: () => void;
  wait: (ms: number) => Promise<void>;
  now?: () => number;
}

const time = (value: string): number => new Date(value).getTime();

export function createScheduleMock(deps: ScheduleDeps) {
  const now = deps.now ?? (() => Date.now());
  function find(id: number): { list: Array<Horaire>; index: number; current: Horaire } {
    const list = deps.trips();
    const index = list.findIndex((trip) => trip.id === id);
    const current = list[index];
    if (current === undefined) {throw new ApiError(404);}
    return { list, index, current };
  }
  return {
    // GET /horaires is public and unfiltered.
    async list(): Promise<Array<Horaire>> {
      await deps.wait(400);
      return deps.trips().map((trip) => deps.withFree(trip));
    },
    // 400 on bad input; 409 when the vehicle already leaves at that exact time.
    async create(input: AdminHoraireInput): Promise<void> {
      await deps.wait(400);
      deps.guard();
      const lines = deps.lines();
      if (hasErrors(validateSchedule(input, lines, deps.vehicles(), now()))) {throw new ApiError(400);}
      const line = lines.find((l) => l.id === input.ligne_id);
      if (line === undefined) {throw new ApiError(400);}
      const list = deps.trips();
      const start = time(input.date_depart);
      if (list.some((trip) => trip.vehicule_id === input.vehicule_id && trip.statut !== "annule" && time(trip.date_depart) === start)) {throw new ApiError(409);}
      const id = list.reduce((max, trip) => Math.max(max, trip.id), 0) + 1;
      deps.created?.(id);
      list.push({
        id, ligne_id: line.id, vehicule_id: input.vehicule_id,
        // The server stores and answers in UTC.
        date_depart: new Date(input.date_depart).toISOString(), date_arrivee: new Date(input.date_arrivee).toISOString(),
        places_libres: 0, statut: "planifie", ligne: line.code, type: line.type, tarif: line.tarif,
        depart: line.depart ?? "", arrivee: line.arrivee ?? "",
      });
    },
    // Only the dates and the status can change.
    async update(id: number, change: HoraireUpdate): Promise<void> {
      await deps.wait(400);
      deps.guard();
      const { list, index, current } = find(id);
      const date_depart = change.date_depart ?? current.date_depart;
      const date_arrivee = change.date_arrivee ?? current.date_arrivee;
      if (hasErrors(validateScheduleTimes(date_depart, date_arrivee))) {throw new ApiError(400);}
      if (change.statut !== undefined && !horaireStatutSchema.safeParse(change.statut).success) {throw new ApiError(400);}
      list[index] = {
        ...current, date_depart: new Date(date_depart).toISOString(), date_arrivee: new Date(date_arrivee).toISOString(),
        statut: change.statut ?? current.statut,
      };
    },
    // Refused (409) while the trip has bookings.
    async remove(id: number): Promise<void> {
      await deps.wait(400);
      deps.guard();
      const { list, index, current } = find(id);
      if (deps.hasBookings(current)) {throw new ApiError(409);}
      list.splice(index, 1);
    },
  };
}
