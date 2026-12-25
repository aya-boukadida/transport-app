import { describe, expect, it } from "vitest";
import { countDown, filterVehicles, needsRepair, sortForMechanic } from "@/lib/yalla/mechanic";
import type { MechanicVehicle } from "@/lib/yalla/mechanic";
import { createMechanicMock } from "@/lib/api-demo-mechanic";

const v = (id: number, immatriculation: string, type: MechanicVehicle["type"], statut: MechanicVehicle["statut"], numero: string | null = null): MechanicVehicle =>
  ({ id, immatriculation, type, numero, capacite: 30, statut });
const fleet = [v(1, "BUS-201", "bus", "actif", "201"), v(2, "SNCFT-214", "train", "en_panne"), v(3, "175 TU 3310", "bus", "maintenance", "B11"), v(4, "166 TU 2907", "louage", "hors_service"), v(5, "193 TU 7748", "louage", "en_panne")];

describe("mechanic vehicle rules", () => {
  it("lists broken-down vehicles first and active ones last", () => {
    expect(sortForMechanic(fleet).map((x) => x.id)).toEqual([5, 2, 3, 4, 1]);
  });
  it("counts vehicles broken down and in maintenance", () => { expect(countDown(fleet)).toEqual({ broken: 2, maintenance: 1 }); });
  it("offers a repair only for vehicles that are not active", () => {
    expect(fleet.filter((x) => needsRepair(x)).map((x) => x.id)).toEqual([2, 3, 4, 5]);
  });
  it("filters by type and status", () => {
    expect(filterVehicles(fleet, { type: "louage" }).map((x) => x.id)).toEqual([4, 5]);
    expect(filterVehicles(fleet, { type: "louage", status: "en_panne" }).map((x) => x.id)).toEqual([5]);
  });
  it("searches the plate and the fleet number", () => {
    expect(filterVehicles(fleet, { query: "sncft 214" }).map((x) => x.id)).toEqual([2]);
    expect(filterVehicles(fleet, { query: "b11" }).map((x) => x.id)).toEqual([3]);
    expect(filterVehicles(fleet, { query: "zzz" })).toEqual([]);
  });
});

describe("demo mechanic routes", () => {
  const full = fleet.map((x) => ({ ...x, chauffeur_id: null, places_libres: 30, en_service: x.statut === "actif" }));
  const mock = createMechanicMock({ vehicles: () => full, guard: () => undefined, wait: () => Promise.resolve() });
  it("repairing sets the vehicle back to active", async () => {
    expect(await mock.repair(2)).toMatchObject({ id: 2, statut: "actif" });
    expect((await mock.list()).find((x) => x.id === 2)?.statut).toBe("actif");
  });
  it("refuses with 409 when the vehicle already works, and 404 when unknown", async () => {
    await expect(mock.repair(1)).rejects.toMatchObject({ status: 409 });
    await expect(mock.repair(99)).rejects.toMatchObject({ status: 404 });
  });
});
