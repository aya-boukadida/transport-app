// Demo-mode lines and vehicles, in the shapes of GET /lignes and GET /vehicules. No network calls here.
import { ApiError } from "./api-error";
import type { Horaire, Ligne, LigneInput, Station, TransportType, Vehicule, VehiculeInput, VehiculeStatut } from "./api-schemas";
import { hasErrors, lineFormOf, validateLine, validateVehicle } from "./yalla/admin";

export interface FleetDeps {
  stations: ReadonlyArray<Station>;
  routes: ReadonlyArray<{ from: string; to: string; type: TransportType; tarif: string }>;
  capacity: Record<TransportType, number>;
  /** The demo timetable itself: deleting a line removes its trips from this list. */
  trips: () => Array<Horaire>;
  /** Trips that hold at least one confirmed booking. */
  bookedTripIds: () => ReadonlySet<number>;
  /** Throws when nobody is signed in. */
  guard: () => void;
  wait: (ms: number) => Promise<void>;
  now?: () => number;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const nextId = (list: ReadonlyArray<{ id: number }>): number => list.reduce((max, item) => Math.max(max, item.id), 0) + 1;

export function createFleetMock(deps: FleetDeps) {
  let lines: Array<Ligne> | null = null;
  let vehicles: Array<Vehicule> | null = null;
  const now = deps.now ?? (() => Date.now());
  const stationId = (nom: string): number => deps.stations.find((s) => s.nom === nom)?.id ?? 0;
  const stationName = (id: number): string => deps.stations.find((s) => s.id === id)?.nom ?? "";

  function getLines(): Array<Ligne> {
    lines ??= deps.routes.map(({ from, to, type, tarif }, index) => ({
      id: index + 1,
      code: `${from.slice(0, 3)}-${to.slice(0, 3)}-${type.slice(0, 3)}`.toUpperCase(),
      station_depart_id: stationId(from), station_arrivee_id: stationId(to), type, tarif, distance_km: null, depart: from, arrivee: to,
    }));
    return lines;
  }
  function vehicle(id: number, immatriculation: string, type: TransportType, statut: VehiculeStatut, chauffeur_id: number | null): Vehicule {
    const capacite = deps.capacity[type];
    return { id, immatriculation, type, numero: `${type.slice(0, 1).toUpperCase()}${String(id).padStart(2, "0")}`, capacite, statut, chauffeur_id, places_libres: capacite, en_service: statut === "actif" };
  }
  function getVehicles(): Array<Vehicule> {
    vehicles ??= [
      // Vehicle 3 is the one the demo driver drives.
      ...deps.routes.map(({ type }, index) => vehicle(index + 1, type === "train" ? `SNCFT-${101 + index}` : `${180 + index} TU ${4200 + index}`, type, "actif", index === 2 ? 2 : null)),
      vehicle(11, "175 TU 3310", "bus", "maintenance", null),
      vehicle(12, "SNCFT-214", "train", "en_panne", null),
      vehicle(13, "201 TU 5521", "louage", "actif", null),
      vehicle(14, "166 TU 2907", "bus", "hors_service", null),
      vehicle(15, "193 TU 7748", "louage", "en_panne", null),
    ];
    return vehicles;
  }
  function find(id: number): { list: Array<Vehicule>; index: number; current: Vehicule } {
    const list = getVehicles();
    const index = list.findIndex((v) => v.id === id);
    const current = list[index];
    if (current === undefined) {throw new ApiError(404);}
    return { list, index, current };
  }

  return {
    getLines,
    getVehicles,
    // GET /lignes is public.
    async lignes(): Promise<Array<Ligne>> {
      await deps.wait(300);
      return [...getLines()];
    },
    async saveLigne(input: LigneInput, id?: number): Promise<Ligne> {
      await deps.wait(400);
      deps.guard();
      const list = getLines();
      if (hasErrors(validateLine(lineFormOf(input), list, id))) {throw new ApiError(400);}
      const index = list.findIndex((l) => l.id === id);
      if (id !== undefined && index < 0) {throw new ApiError(404);}
      const saved: Ligne = {
        id: id ?? nextId(list), code: input.code.trim().toUpperCase(), type: input.type,
        station_depart_id: input.station_depart_id, station_arrivee_id: input.station_arrivee_id,
        tarif: input.tarif.toFixed(3), distance_km: input.distance_km === undefined ? null : input.distance_km.toFixed(2),
        depart: stationName(input.station_depart_id), arrivee: stationName(input.station_arrivee_id),
      };
      if (index >= 0) {list[index] = saved;} else {list.push(saved);}
      for (const trip of deps.trips()) {
        if (trip.ligne_id === saved.id) {trip.tarif = saved.tarif;}
      }
      return saved;
    },
    // Refused (409) while a trip of the line has bookings; trips without bookings go with the line.
    async deleteLigne(id: number): Promise<void> {
      await deps.wait(400);
      deps.guard();
      const list = getLines();
      const index = list.findIndex((l) => l.id === id);
      if (index < 0) {throw new ApiError(404);}
      const trips = deps.trips();
      const booked = deps.bookedTripIds();
      if (trips.some((trip) => trip.ligne_id === id && booked.has(trip.id))) {throw new ApiError(409);}
      for (let i = trips.length - 1; i >= 0; i--) {
        if (trips[i]?.ligne_id === id) {trips.splice(i, 1);}
      }
      list.splice(index, 1);
    },
    async vehicules(): Promise<Array<Vehicule>> {
      await deps.wait(300);
      deps.guard();
      return [...getVehicles()];
    },
    async saveVehicule(input: VehiculeInput, id?: number): Promise<Vehicule> {
      await deps.wait(400);
      deps.guard();
      const list = getVehicles();
      if (hasErrors(validateVehicle(input, list, id))) {throw new ApiError(400);}
      const base = { immatriculation: input.immatriculation.trim().toUpperCase(), type: input.type, numero: input.numero ?? null, capacite: input.capacite };
      if (id === undefined) {
        const created: Vehicule = { ...base, id: nextId(list), statut: "actif", chauffeur_id: null, places_libres: input.capacite, en_service: true };
        list.push(created);
        return created;
      }
      const { index, current } = find(id);
      const updated: Vehicule = { ...current, ...base, statut: input.statut, en_service: input.statut === "actif" };
      list[index] = updated;
      return updated;
    },
    // Refused (409) while an upcoming schedule uses the vehicle.
    async deleteVehicule(id: number): Promise<void> {
      await deps.wait(400);
      deps.guard();
      const { list, index } = find(id);
      if (deps.trips().some((trip) => trip.vehicule_id === id && new Date(trip.date_depart).getTime() > now())) {throw new ApiError(409);}
      list.splice(index, 1);
    },
    async setStatut(id: number, statut: "en_panne" | "actif"): Promise<Vehicule> {
      await deps.wait(300);
      deps.guard();
      const { list, index, current } = find(id);
      const updated: Vehicule = { ...current, statut, en_service: statut === "actif" };
      list[index] = updated;
      return updated;
    },
    // Demo rule: driver accounts are the emails that contain "driver".
    async assignDriver(id: number, email: string): Promise<void> {
      await deps.wait(400);
      deps.guard();
      if (!EMAIL_RE.test(email)) {throw new ApiError(400);}
      const { list, index, current } = find(id);
      if (!email.toLowerCase().includes("driver")) {throw new ApiError(404);}
      list[index] = { ...current, chauffeur_id: 2 + (email.length % 50) };
    },
  };
}
