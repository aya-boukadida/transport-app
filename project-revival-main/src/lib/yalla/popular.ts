import { visibleTrips, type Horaire, type Station, type TransportType } from "@/lib/api";

// The contract has no popular-route directory. Names are curated; fares/types come from horaires only.
export const POPULAR_ROUTES = [
  ["Tunis", "Sousse"], ["Tunis", "Sfax"], ["Tunis", "Bizerte"],
  ["Sousse", "Monastir"], ["Sousse", "Sfax"], ["Sfax", "Gabes"],
] as const;
const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export function stationFor(stations: Station[], name: string) {
  return stations.find((station) => normalize(station.nom) === normalize(name) || normalize(station.ville) === normalize(name));
}
export function routeSummary(trips: Horaire[], now = Date.now()) {
  const available = visibleTrips(trips, now);
  const lowest = available.filter((trip) => Number.isFinite(Number(trip.tarif))).toSorted((a, b) => Number(a.tarif) - Number(b.tarif))[0];
  const types: TransportType[] = ["train", "bus", "louage"];
  return { price: lowest?.tarif, types: types.filter((type) => available.some((trip) => trip.type === type)) };
}