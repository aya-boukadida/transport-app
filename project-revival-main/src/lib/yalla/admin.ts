// Admin input rules, shared by the admin forms and the demo server so both refuse the same things.
import type { AdminHoraireInput, LigneInput, Ligne, TransportType, Vehicule, VehiculeInput } from "@/lib/api-schemas";

export type FieldErrors<K extends string> = Partial<Record<K, boolean>>;

// What the line form holds: the fare and distance stay text until they are valid.
export interface LineForm { code: string; station_depart_id: number; station_arrivee_id: number; type: TransportType; tarif: string; distance_km: string }
type LineErrors = FieldErrors<"code" | "stations" | "tarif" | "distance">;

export function validateLine(input: LineForm, lines: ReadonlyArray<Ligne>, editingId?: number): LineErrors {
  const errors: LineErrors = {};
  const code = input.code.trim().toUpperCase();
  if (code === "" || lines.some((line) => line.id !== editingId && line.code.toUpperCase() === code)) {errors.code = true;}
  if (input.station_depart_id <= 0 || input.station_arrivee_id <= 0 || input.station_depart_id === input.station_arrivee_id) {errors.stations = true;}
  if (!/^\d{1,4}(?:\.\d{1,3})?$/u.test(input.tarif) || Number(input.tarif) <= 0) {errors.tarif = true;}
  // The distance is optional.
  const distance = input.distance_km.trim();
  if (distance !== "" && (!/^\d{1,5}(?:\.\d{1,2})?$/u.test(distance) || Number(distance) <= 0)) {errors.distance = true;}
  return errors;
}

// The API takes numbers and answers with strings ("12.500", "140.00").
export function toLigneInput(form: LineForm): LigneInput {
  const distance = form.distance_km.trim();
  return {
    code: form.code.trim().toUpperCase(), type: form.type,
    station_depart_id: form.station_depart_id, station_arrivee_id: form.station_arrivee_id,
    tarif: Number(form.tarif), ...(distance === "" ? {} : { distance_km: Number(distance) }),
  };
}
export function lineFormOf(line: Pick<Ligne, "code" | "type" | "station_depart_id" | "station_arrivee_id"> & { tarif: string | number; distance_km?: string | number | null | undefined }): LineForm {
  return {
    code: line.code, type: line.type, station_depart_id: line.station_depart_id, station_arrivee_id: line.station_arrivee_id,
    tarif: String(line.tarif), distance_km: line.distance_km === undefined || line.distance_km === null ? "" : String(Number(line.distance_km)),
  };
}

export function validateVehicle(input: Pick<VehiculeInput, "immatriculation" | "capacite">, vehicles: ReadonlyArray<Vehicule>, editingId?: number): FieldErrors<"immatriculation" | "capacite"> {
  const errors: FieldErrors<"immatriculation" | "capacite"> = {};
  const plate = input.immatriculation.trim().toUpperCase();
  if (plate === "" || vehicles.some((v) => v.id !== editingId && v.immatriculation.toUpperCase() === plate)) {errors.immatriculation = true;}
  if (!Number.isInteger(input.capacite) || input.capacite < 1 || input.capacite > 500) {errors.capacite = true;}
  return errors;
}

// Only active vehicles of the same transport type as the line may run it.
export function eligibleVehicles(line: Ligne | undefined, vehicles: ReadonlyArray<Vehicule>): Array<Vehicule> {
  if (line === undefined) {return [];}
  return vehicles.filter((v) => v.statut === "actif" && v.type === line.type);
}

export function validateSchedule(
  input: AdminHoraireInput,
  lines: ReadonlyArray<Ligne>,
  vehicles: ReadonlyArray<Vehicule>,
  now = Date.now(),
): FieldErrors<"ligne" | "vehicule" | "depart" | "arrivee"> {
  const errors: FieldErrors<"ligne" | "vehicule" | "depart" | "arrivee"> = {};
  const line = lines.find((l) => l.id === input.ligne_id);
  if (line === undefined) {errors.ligne = true;}
  if (!eligibleVehicles(line, vehicles).some((v) => v.id === input.vehicule_id)) {errors.vehicule = true;}
  const start = new Date(input.date_depart).getTime();
  const end = new Date(input.date_arrivee).getTime();
  if (Number.isNaN(start) || start <= now) {errors.depart = true;}
  if (Number.isNaN(end) || Number.isNaN(start) || end <= start) {errors.arrivee = true;}
  return errors;
}

// Editing a trip only checks that it arrives after it leaves: a past trip can still be marked finished or cancelled.
export function validateScheduleTimes(depart: string, arrivee: string): FieldErrors<"depart" | "arrivee"> {
  const errors: FieldErrors<"depart" | "arrivee"> = {};
  const start = new Date(depart).getTime();
  const end = new Date(arrivee).getTime();
  if (Number.isNaN(start)) {errors.depart = true;}
  if (Number.isNaN(end) || Number.isNaN(start) || end <= start) {errors.arrivee = true;}
  return errors;
}

export function hasErrors(errors: Partial<Record<string, boolean>>): boolean {
  return Object.values(errors).some((value) => value === true);
}
