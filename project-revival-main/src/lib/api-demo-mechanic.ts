// Demo-mode mechanic routes, in the shapes of GET /mecanicien/vehicules and PUT /mecanicien/vehicules/:id/reparer. No network calls here.
import { ApiError } from "./api-error";
import type { Vehicule } from "./api-schemas";
import { sortForMechanic } from "./yalla/mechanic";
import type { MechanicVehicle } from "./yalla/mechanic";

export interface MechanicDeps {
  /** The demo vehicle list itself, shared with the admin area. */
  vehicles: () => Array<Vehicule>;
  /** Throws when nobody is signed in. */
  guard: () => void;
  wait: (ms: number) => Promise<void>;
}
const view = (v: Vehicule): MechanicVehicle => ({ id: v.id, immatriculation: v.immatriculation, type: v.type, numero: v.numero ?? null, capacite: v.capacite, statut: v.statut });

export function createMechanicMock(deps: MechanicDeps) {
  return {
    // Vehicles that are not active come first.
    async list(): Promise<Array<MechanicVehicle>> {
      await deps.wait(400);
      deps.guard();
      return sortForMechanic(deps.vehicles().map(view));
    },
    // 404 for an unknown vehicle, 409 when it is already active.
    async repair(id: number): Promise<MechanicVehicle> {
      await deps.wait(400);
      deps.guard();
      const list = deps.vehicles();
      const index = list.findIndex((v) => v.id === id);
      const current = list[index];
      if (current === undefined) {throw new ApiError(404);}
      if (current.statut === "actif") {throw new ApiError(409);}
      const repaired: Vehicule = { ...current, statut: "actif", en_service: true };
      list[index] = repaired;
      return view(repaired);
    },
  };
}
