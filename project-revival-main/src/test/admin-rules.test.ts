import { describe, expect, it } from "vitest";
import { eligibleVehicles, toLigneInput, validateLine, validateSchedule, validateScheduleTimes, validateVehicle } from "@/lib/yalla/admin";
import { createScheduleMock } from "@/lib/api-demo-schedules";
import { tunisIso } from "@/lib/yalla/format";
import { createFleetMock } from "@/lib/api-demo-fleet";
import { ApiError } from "@/lib/api";
import type { Horaire } from "@/lib/api";
import type { Ligne, Vehicule } from "@/lib/api";

const now = new Date("2026-12-05T12:00:00Z").getTime();
const line: Ligne = { id: 1, code: "TUN-SOU-BUS", station_depart_id: 1, station_arrivee_id: 2, type: "bus", tarif: "10.200" };
const vehicle = (id: number, immatriculation: string, type: Vehicule["type"], statut: Vehicule["statut"]): Vehicule =>
  ({ id, immatriculation, type, numero: null, capacite: 30, statut, chauffeur_id: null, places_libres: 30, en_service: statut === "actif" });
const vehicles: Array<Vehicule> = [
  vehicle(1, "100 TU 1", "bus", "actif"),
  vehicle(2, "101 TU 2", "bus", "en_panne"),
  vehicle(3, "TRAIN-3", "train", "actif"),
  vehicle(4, "102 TU 4", "bus", "maintenance"),
];
const ok = { ligne_id: 1, vehicule_id: 1, date_depart: "2026-12-06T08:00:00Z", date_arrivee: "2026-12-06T10:00:00Z" };

describe("admin schedule rules", () => {
  it("accepts a future trip on an active vehicle of the line's type", () => { expect(validateSchedule(ok, [line], vehicles, now)).toEqual({}); });
  it("refuses a departure in the past", () => { expect(validateSchedule({ ...ok, date_depart: "2026-12-05T11:00:00Z" }, [line], vehicles, now).depart).toBe(true); });
  it("refuses an arrival before the departure", () => { expect(validateSchedule({ ...ok, date_arrivee: "2026-12-06T07:00:00Z" }, [line], vehicles, now).arrivee).toBe(true); });
  it("refuses a broken-down vehicle", () => { expect(validateSchedule({ ...ok, vehicule_id: 2 }, [line], vehicles, now).vehicule).toBe(true); });
  it("refuses a vehicle of another transport type", () => { expect(validateSchedule({ ...ok, vehicule_id: 3 }, [line], vehicles, now).vehicule).toBe(true); });
  it("offers only active vehicles of the same type", () => { expect(eligibleVehicles(line, vehicles).map((v) => v.id)).toEqual([1]); });
});

describe("admin line and vehicle rules", () => {
  const input = { code: "TUN-SFA-BUS", station_depart_id: 1, station_arrivee_id: 3, type: "bus" as const, tarif: "18.700", distance_km: "" };
  it("refuses a line code already used", () => { expect(validateLine({ ...input, code: "tun-sou-bus" }, [line]).code).toBe(true); });
  it("refuses the same station at both ends", () => { expect(validateLine({ ...input, station_arrivee_id: 1 }, [line]).stations).toBe(true); });
  it("refuses a zero fare", () => { expect(validateLine({ ...input, tarif: "0" }, [line]).tarif).toBe(true); });
  it("refuses a duplicate plate", () => { expect(validateVehicle({ immatriculation: "100 tu 1", capacite: 30 }, vehicles).immatriculation).toBe(true); });
  it("lets the distance stay empty but refuses a zero distance", () => {
    expect(validateLine(input, [line]).distance).toBeUndefined();
    expect(validateLine({ ...input, distance_km: "0" }, [line]).distance).toBe(true);
  });
  it("sends the fare and distance as numbers and leaves out an empty distance", () => {
    expect(toLigneInput({ ...input, tarif: "12.500", distance_km: "140" })).toMatchObject({ tarif: 12.5, distance_km: 140 });
    expect(toLigneInput(input)).not.toHaveProperty("distance_km");
  });
});

const trip = (id: number, ligne_id: number, vehicule_id: number): Horaire => ({
  id, ligne_id, vehicule_id, date_depart: "2026-12-06T08:00:00Z", date_arrivee: "2026-12-06T10:00:00Z", places_libres: 0,
  statut: "planifie", ligne: "X", type: "bus", tarif: "10.200", depart: "Tunis", arrivee: "Sousse",
});
const status = (error: unknown): number => (error instanceof ApiError ? error.status : -1);

function setup() {
  const trips = [trip(1, 1, 1), trip(2, 2, 2)];
  const fleet = createFleetMock({
    stations: [{ id: 1, nom: "Tunis", ville: "Tunis" }, { id: 2, nom: "Sousse", ville: "Sousse" }],
    routes: [{ from: "Tunis", to: "Sousse", type: "bus", tarif: "10.200" }, { from: "Sousse", to: "Tunis", type: "bus", tarif: "10.200" }],
    capacity: { train: 40, bus: 30, louage: 8 },
    trips: () => trips, bookedTripIds: () => new Set([1]), guard: () => {}, wait: () => Promise.resolve(), now: () => now,
  });
  return { fleet, trips };
}

describe("demo lines and vehicles follow the contract", () => {
  it("refuses to delete a line that has bookings", async () => {
    const { fleet } = setup();
    expect(status(await fleet.deleteLigne(1).catch((e: unknown) => e))).toBe(409);
  });
  it("deletes a line without bookings together with its trips", async () => {
    const { fleet, trips } = setup();
    await fleet.deleteLigne(2);
    expect(trips.map((t) => t.id)).toEqual([1]);
    expect((await fleet.lignes()).map((l) => l.id)).toEqual([1]);
  });
  it("refuses to delete a vehicle used by a schedule", async () => {
    const { fleet } = setup();
    expect(status(await fleet.deleteVehicule(1).catch((e: unknown) => e))).toBe(409);
  });
  it("takes a broken-down vehicle out of service", async () => {
    const { fleet } = setup();
    expect(await fleet.setStatut(1, "en_panne")).toMatchObject({ statut: "en_panne", en_service: false });
    expect(await fleet.setStatut(1, "actif")).toMatchObject({ statut: "actif", en_service: true });
  });
  it("answers 400 to a malformed driver email and 404 to an unknown driver", async () => {
    const { fleet } = setup();
    expect(status(await fleet.assignDriver(1, "nope").catch((e: unknown) => e))).toBe(400);
    expect(status(await fleet.assignDriver(1, "sami@example.com").catch((e: unknown) => e))).toBe(404);
    await fleet.assignDriver(1, "driver@example.com");
    expect((await fleet.vehicules()).find((v) => v.id === 1)?.chauffeur_id).toEqual(expect.any(Number));
  });
});

function scheduleSetup() {
  const trips = [trip(1, 1, 1), trip(2, 1, 1)];
  const mock = createScheduleMock({
    trips: () => trips, lines: () => [{ ...line, depart: "Tunis", arrivee: "Sousse" }], vehicles: () => vehicles,
    hasBookings: (t) => t.id === 1, withFree: (t) => t, guard: () => {}, wait: () => Promise.resolve(), now: () => now,
  });
  return { mock, trips };
}

describe("schedules follow the contract", () => {
  it("sends dates with the Tunisia offset", () => { expect(tunisIso("2026-12-12T08:00")).toBe("2026-12-12T08:00:00+01:00"); });
  it("lets a past trip be edited but not arrive before it leaves", () => {
    expect(validateScheduleTimes("2020-01-01T08:00:00+01:00", "2020-01-01T10:00:00+01:00")).toEqual({});
    expect(validateScheduleTimes("2020-01-01T08:00:00+01:00", "2020-01-01T07:00:00+01:00").arrivee).toBe(true);
  });
  it("creates a planned trip and stores its dates in UTC", async () => {
    const { mock, trips } = scheduleSetup();
    await mock.create({ ligne_id: 1, vehicule_id: 1, date_depart: "2026-12-07T09:00:00+01:00", date_arrivee: "2026-12-07T11:00:00+01:00" });
    expect(trips.at(-1)).toMatchObject({ statut: "planifie", date_depart: "2026-12-07T08:00:00.000Z", depart: "Tunis", arrivee: "Sousse" });
  });
  it("answers 400 to a vehicle that is not active and 409 to a vehicle already leaving at that time", async () => {
    const { mock } = scheduleSetup();
    expect(status(await mock.create({ ...ok, vehicule_id: 2 }).catch((e: unknown) => e))).toBe(400);
    expect(status(await mock.create(ok).catch((e: unknown) => e))).toBe(409);
  });
  it("changes only the status when only the status is sent", async () => {
    const { mock, trips } = scheduleSetup();
    await mock.update(1, { statut: "annule" });
    expect(trips[0]).toMatchObject({ statut: "annule", date_depart: "2026-12-06T08:00:00.000Z" });
  });
  it("refuses to delete a trip that has bookings and deletes one without", async () => {
    const { mock, trips } = scheduleSetup();
    expect(status(await mock.remove(1).catch((e: unknown) => e))).toBe(409);
    await mock.remove(2);
    expect(trips.map((t) => t.id)).toEqual([1]);
  });
});
