// Pure rules for the mechanic area: which vehicles come first, the counters, and the filters.
import type { TransportType, Vehicule, VehiculeStatut } from "../api-schemas";

export type MechanicVehicle = Pick<Vehicule, "id" | "immatriculation" | "type" | "numero" | "capacite" | "statut">;
export interface MechanicFilters { type?: TransportType | undefined; status?: VehiculeStatut | undefined; query?: string | undefined }

export const MECHANIC_TYPES: ReadonlyArray<TransportType> = ["train", "bus", "louage"];
// Broken-down vehicles first, working ones last.
export const MECHANIC_STATUSES: ReadonlyArray<VehiculeStatut> = ["en_panne", "maintenance", "hors_service", "actif"];

export function needsRepair(vehicle: Pick<Vehicule, "statut">): boolean {
  return vehicle.statut !== "actif";
}
export function sortForMechanic<T extends MechanicVehicle>(list: ReadonlyArray<T>): Array<T> {
  return list.toSorted((a, b) => MECHANIC_STATUSES.indexOf(a.statut) - MECHANIC_STATUSES.indexOf(b.statut) || a.immatriculation.localeCompare(b.immatriculation));
}
export function countDown(list: ReadonlyArray<MechanicVehicle>): { broken: number; maintenance: number } {
  return { broken: list.filter((v) => v.statut === "en_panne").length, maintenance: list.filter((v) => v.statut === "maintenance").length };
}
const plain = (value: string): string => value.toLowerCase().replace(/[\s-]/gu, "");
// The search looks in the plate and the fleet number, ignoring case, spaces and dashes.
export function filterVehicles<T extends MechanicVehicle>(list: ReadonlyArray<T>, filters: MechanicFilters): Array<T> {
  const query = plain(filters.query ?? "");
  return list.filter((v) =>
    (filters.type === undefined || v.type === filters.type)
    && (filters.status === undefined || v.statut === filters.status)
    && (query === "" || plain(v.immatriculation).includes(query) || plain(v.numero ?? "").includes(query)));
}
