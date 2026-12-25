// Every network call of the app lives here. Routes follow yalla-api-contract.md only.
// Base URL: VITE_API_URL, or http://<host>:3000. Demo mode: VITE_USE_MOCK=true.
import { z } from "zod";
import type { Dictionary } from "./yalla/en";
import { ApiError } from "./api-error";
import { createFleetMock } from "./api-demo-fleet";
import { createScheduleMock } from "./api-demo-schedules";
import { createStaffMock } from "./api-demo-staff";
import { demoStats } from "./api-demo-stats";
import { createReportMock } from "./api-demo-reports";
import { createMechanicMock } from "./api-demo-mechanic";
import type { MechanicVehicle } from "./yalla/mechanic";
import { reportFileName, reportsOf } from "./yalla/reports";
import type { Report, ReportPeriod } from "./yalla/reports";
import { saveBlob } from "./yalla/download";
import { sameTariff } from "./yalla/tickets";
import type { ReservationChange } from "./yalla/tickets";
import type { StatsInput } from "./yalla/stats";

import { tripsFromTimetable } from "./yalla/driver";
import { stationSchema, horaireSchema, userSchema, profileSchema, loginSchema, reservationCreatedSchema, paiementSchema, billetSchema, reservationItemSchema, scanSchema, passagerSchema, driverHoraireSchema, placesSchema, ligneSchema, vehiculeSchema, statsSchema, louageSchema, positionSchema, staffSchema, staffCreatedSchema, mockReservationSchema } from "./api-schemas";
import type { TransportType, Station, Horaire, User, LoginResponse, RegisterInput, ReservationCreated, Paiement, Billet, ReservationItem, ScanResponse, Passager, DriverHoraire, Places, Ligne, LigneInput, Vehicule, VehiculeInput, Louage, Position, PositionInput, AdminHoraireInput, HoraireUpdate, Staff, StaffCreated, StaffInput, StaffUpdate, MockReservation } from "./api-schemas";
import { getSession, clearSession } from "./api-session";
export type * from "./api-schemas";
export { horaireStatutSchema } from "./api-schemas";
export { ApiError } from "./api-error";
export { getSession, setSession, clearSession } from "./api-session";

export const USE_MOCK = import.meta.env["VITE_USE_MOCK"] === "true";
export const EXPIRED_LOGIN_URL = "/auth?mode=login&expired=1";

/* ---------- HTTP ---------- */

function baseUrl(): string {
  const fromEnv = z.string().min(1).safeParse(import.meta.env["VITE_API_URL"]);
  return fromEnv.success ? fromEnv.data : `http://${window.location.hostname}:3000`;
}

function handleExpiredSession(): never {
  clearSession();
  window.location.assign(EXPIRED_LOGIN_URL);
  throw new ApiError(401);
}

interface RequestOptions { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown; auth?: boolean }

async function sendRaw(path: string, { method = "GET", body, auth = false }: RequestOptions): Promise<Response> {
  const headers = new Headers({ "Content-Type": "application/json" });
  if (auth) {
    const session = getSession();
    if (session === null) {handleExpiredSession();}
    headers.set("Authorization", `Bearer ${session.token}`);
  }
  const init: RequestInit = { method, headers };
  if (body !== undefined) {init.body = JSON.stringify(body);}
  let response: Response;
  try {
    response = await fetch(`${baseUrl()}${path}`, init);
  } catch {
    throw new ApiError(0);
  }
  if (response.status === 401 && auth) {handleExpiredSession();}
  if (!response.ok) {throw new ApiError(response.status);}
  return response;
}
async function send(path: string, options: RequestOptions): Promise<string> {
  return (await sendRaw(path, options)).text();
}

// Reads a JSON reply and checks it against the contract shape; a mismatch counts as a server error.
async function request<T>(path: string, schema: z.ZodType<T>, options: RequestOptions = {}): Promise<T> {
  const text = await send(path, options);
  let parsed: z.ZodSafeParseResult<T>;
  try {
    parsed = schema.safeParse(JSON.parse(text));
  } catch {
    throw new ApiError(500);
  }
  if (!parsed.success) {throw new ApiError(500);}
  return parsed.data;
}

async function requestVoid(path: string, options: RequestOptions): Promise<void> {
  await send(path, options);
}

export type ErrorContext = keyof Dictionary["errors"]["conflicts"];

/** Maps an HTTP status to localized text; `context` lets a screen override the 409 text. */
export function errorMessage(error: unknown, t: Dictionary, context?: ErrorContext): string {
  const status = error instanceof ApiError ? error.status : 500;
  if (status === 0) {return t.errors.network;}
  if (status === 400) {return t.errors.invalid;}
  if (status === 401) {return t.errors.session;}
  if (status === 403) {return t.errors.forbidden;}
  if (status === 404) {return t.errors.notFound;}
  if (status === 409) {return context ? t.errors.conflicts[context] : t.errors.conflict;}
  if (status === 429) {return t.errors.tooMany;}
  return t.errors.server;
}

// The contract's /reservations list has no `type`; the line code ends with it (TUN-SOU-BUS).
export function typeFromLigne(ligne: string): TransportType | null {
  const end = ligne.split("-").at(-1)?.toLowerCase() ?? "";
  if (end.startsWith("tra")) {return "train";}
  if (end.startsWith("bus")) {return "bus";}
  if (end.startsWith("lou")) {return "louage";}
  return null;
}

/* ---------- Demo mode: same shapes as the contract ---------- */

const wait = (ms = 500): Promise<void> => new Promise<void>((resolve) => { setTimeout(resolve, ms); });
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const CAPACITY: Record<TransportType, number> = { train: 40, bus: 30, louage: 8 };
const MOCK_STATIONS: Array<Station> = ["Tunis", "Sousse", "Sfax", "Bizerte", "Monastir", "Gabès"].map((nom, i) => ({ id: i + 1, nom, ville: nom }));

const ROUTES: Array<[string, string, TransportType, Array<number>, number, string]> = [
  ["Tunis", "Sousse", "train", [7, 12, 17], 2.25, "9.500"],
  ["Tunis", "Sousse", "bus", [6, 9, 15], 2.5, "10.200"],
  ["Tunis", "Sousse", "louage", [8, 10, 14, 16], 2, "11.800"],
  ["Tunis", "Sfax", "train", [6, 13, 18], 4.5, "18.700"],
  ["Tunis", "Sfax", "louage", [8, 12], 3.5, "21.500"],
  ["Tunis", "Bizerte", "bus", [7, 11, 16], 1.5, "4.000"],
  ["Tunis", "Bizerte", "louage", [8, 13], 1.25, "6.400"],
  ["Sousse", "Sfax", "louage", [9, 11, 17], 1.75, "9.900"],
  ["Sousse", "Monastir", "train", [7, 9, 15], 0.5, "1.500"],
  ["Sfax", "Gabès", "louage", [8, 12, 16], 2, "14.000"],
];

const MOCK_KEY = "yalla.demo.reservations";
let catalogue: Array<Horaire> | null = null;
const createdTrips = new Set<number>();

function tunisDay(ms: number) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tunis" }).format(new Date(ms));
}

function getCatalogue(): Array<Horaire> {
  if (catalogue) {return catalogue;}
  const list: Array<Horaire> = [];
  let id = 1000;
  for (let d = 0; d < 14; d++) {
    const day = tunisDay(Date.now() + d * DAY);
    for (const [index, [a, b, type, hours, duration, tarif]] of ROUTES.entries()) {
      for (const [from, to] of [[a, b], [b, a]] as const) {
        for (const hour of hours) {
          const start = new Date(`${day}T${String(hour).padStart(2, "0")}:00:00+01:00`);
          list.push({
            id: id++, ligne_id: index + 1, vehicule_id: index + 1,
            date_depart: start.toISOString(),
            date_arrivee: new Date(start.getTime() + duration * 60 * MINUTE).toISOString(),
            places_libres: 0, statut: "planifie",
            ligne: `${from.slice(0, 3)}-${to.slice(0, 3)}-${type.slice(0, 3)}`.toUpperCase(),
            type, tarif, depart: from, arrivee: to,
          });
        }
      }
    }
  }
  catalogue = list;
  return list;
}

// First visit of a demo session: one paid, one unpaid and one cancelled (refunded) booking on the first trips that leave after tomorrow.
function seedMock(): void {
  const trips = getCatalogue().filter((t) => new Date(t.date_depart).getTime() > Date.now() + DAY).slice(0, 3);
  const list = trips.map((trip, index): MockReservation => {
    const taken = baseTaken(trip);
    const seat = Array.from({ length: CAPACITY[trip.type] }, (_, i) => i + 1).find((n) => !taken.has(n)) ?? 1;
    const at = new Date(Date.now() - (index + 1) * 60 * MINUTE).toISOString();
    const r = { id: 21 + index, utilisateur_id: 1, horaire_id: trip.id, numero_place: seat, date_reservation: at, statut: index === 2 ? "annulee" as const : "confirmee" as const, paid: index !== 1, utilise: false, code: "", ...(index === 1 ? {} : { paid_at: at }) };
    return { ...r, code: mockCode(r) };
  });
  writeMock(list);
}
function readMock(): Array<MockReservation> {
  try {
    if (window.sessionStorage.getItem(MOCK_KEY) === null) {seedMock();}
    const parsed = z.array(mockReservationSchema).safeParse(JSON.parse(window.sessionStorage.getItem(MOCK_KEY) ?? "[]"));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}
function writeMock(list: Array<MockReservation>): void {
  window.sessionStorage.setItem(MOCK_KEY, JSON.stringify(list));
}

// Seats taken by other (fake) passengers, stable for a given trip.
function baseTaken(trip: Horaire): Set<number> {
  // A trip the admin just created starts empty.
  if (createdTrips.has(trip.id)) {return new Set();}
  const cap = CAPACITY[trip.type];
  const count = Math.floor((((trip.id * 37) % 100) / 100) * cap * 0.8);
  const seats = new Set<number>();
  let n = trip.id;
  while (seats.size < count) {
    n = (n * 16_807) % 2_147_483_647;
    seats.add((n % cap) + 1);
  }
  return seats;
}
function takenOf(trip: Horaire) {
  const seats = baseTaken(trip);
  for (const r of readMock()) {if (r.horaire_id === trip.id && r.statut === "confirmee") {seats.add(r.numero_place);}}
  return [...seats].toSorted((x, y) => x - y);
}
function withFree(trip: Horaire): Horaire {
  return { ...trip, places_libres: CAPACITY[trip.type] - takenOf(trip).length };
}
const left = (trip: Horaire): boolean => new Date(trip.date_depart).getTime() <= Date.now();
function findTrip(id: number) {
  const trip = getCatalogue().find((t) => t.id === id);
  if (!trip) {throw new ApiError(404);}
  return trip;
}
function mockAuth() {
  if (!getSession()) {handleExpiredSession();}
}
function mockCode(r: { id: number; horaire_id: number; numero_place: number }) {
  return `RES${r.id}.HOR${r.horaire_id}.PL${r.numero_place}.${((r.id * 7919 + r.numero_place) % 1_679_616).toString(36).padStart(4, "0")}`;
}
// Demo QR image: a data URL so demo mode needs no server.
async function mockQrImage(text: string): Promise<string> {
  const QRCode = await import("qrcode");
  return QRCode.toDataURL(text, { margin: 1, width: 288 });
}

const mock = {
  async register(input: RegisterInput): Promise<User> {
    await wait();
    if (input.email.toLowerCase().includes("taken")) {throw new ApiError(409);}
    if (input.mot_de_passe.length < 8) {throw new ApiError(400);}
    window.sessionStorage.setItem("yalla.demo.profile", JSON.stringify({ id: 1, nom: input.nom, prenom: input.prenom, email: input.email }));
    return { id: 1, nom: input.nom, prenom: input.prenom, email: input.email, role: "passager" };
  },
  async login(email: string, mot_de_passe: string): Promise<LoginResponse> {
    await wait();
    if (!email || !mot_de_passe) {throw new ApiError(400);}
    if (email.toLowerCase().includes("locked")) {throw new ApiError(429);}
    if (mot_de_passe.length < 8) {throw new ApiError(401);}
    return { token: `demo.${Math.random().toString(36).slice(2)}`, role: email.toLowerCase().includes("admin") ? "administrateur" : email.toLowerCase().includes("driver") ? "chauffeur" : email.toLowerCase().includes("mechanic") ? "mecanicien" : "passager" };
  },
  async me(): Promise<User> {
    await wait(200);
    mockAuth();
    const raw = window.sessionStorage.getItem("yalla.demo.profile");
    const stored = raw === null ? null : profileSchema.safeParse(JSON.parse(raw));
    const p = stored?.success === true ? stored.data : { id: 1, nom: "Ben Ali", prenom: "Sami", email: "sami@example.com" };
    return { ...p, role: getSession()?.role ?? "passager" };
  },
  async stations(): Promise<Array<Station>> {
    await wait(200);
    return MOCK_STATIONS;
  },
  async horaires(depart: number, arrivee: number): Promise<Array<Horaire>> {
    await wait(500);
    const from = MOCK_STATIONS.find((s) => s.id === depart)?.nom;
    const to = MOCK_STATIONS.find((s) => s.id === arrivee)?.nom;
    return getCatalogue().filter((t) => t.depart === from && t.arrivee === to && t.statut !== "annule").map((t) => withFree(t));
  },
  async places(horaireId: number): Promise<Places> {
    await wait(200);
    mockAuth();
    return { places_prises: takenOf(findTrip(horaireId)) };
  },
  async reserve(horaire_id: number, numero_place: number): Promise<ReservationCreated> {
    await wait(500);
    mockAuth();
    const trip = findTrip(horaire_id);
    if (!Number.isInteger(numero_place) || numero_place < 1 || numero_place > CAPACITY[trip.type]) {throw new ApiError(400);}
    if (new Date(trip.date_depart).getTime() <= Date.now() || takenOf(trip).includes(numero_place)) {throw new ApiError(409);}
    const list = readMock();
    const id = list.reduce((m, r) => Math.max(m, r.id), 30) + 1;
    const r: MockReservation = { id, utilisateur_id: 1, horaire_id, numero_place, date_reservation: new Date().toISOString(), statut: "confirmee", paid: false, utilise: false, code: "" };
    r.code = mockCode(r);
    writeMock([...list, r]);
    const { paid: _p, code: _c, utilise: _u, ...created } = r;
    return created;
  },
  async pay(reservation_id: number): Promise<Paiement> {
    await wait(900);
    mockAuth();
    const list = readMock();
    const r = list.find((x) => x.id === reservation_id);
    if (!r) {throw new ApiError(404);}
    if (r.paid) {throw new ApiError(409);}
    r.paid = true;
    r.paid_at = new Date().toISOString();
    writeMock(list);
    return { id: r.id, reservation_id, montant: findTrip(r.horaire_id).tarif, methode: "simule", statut: "valide", date_paiement: r.paid_at };
  },
  async billet(reservationId: number): Promise<Billet> {
    await wait(300);
    mockAuth();
    const r = readMock().find((x) => x.id === reservationId);
    if (!r) {throw new ApiError(404);}
    return { reservation_id: r.id, code_qr: r.code, utilise: r.utilise, image: await mockQrImage(r.code) };
  },
  async reservations(): Promise<Array<ReservationItem>> {
    await wait(400);
    mockAuth();
    return readMock().map((r) => {
      const t = findTrip(r.horaire_id);
      return { id: r.id, horaire_id: r.horaire_id, numero_place: r.numero_place, statut: r.statut, date_reservation: r.date_reservation, date_depart: t.date_depart, date_arrivee: t.date_arrivee, ligne: t.ligne, tarif: t.tarif, depart: t.depart, arrivee: t.arrivee };
    });
  },
  // A cancelled paid booking shows its payment as refunded.
  async paiements(): Promise<Array<Paiement>> {
    await wait(300);
    mockAuth();
    return readMock().filter((r) => r.paid).map((r) => ({ id: r.id, reservation_id: r.id, montant: findTrip(r.horaire_id).tarif, methode: "simule", statut: r.statut === "annulee" ? "rembourse" : "valide", date_paiement: r.paid_at ?? r.date_reservation }));
  },
  // 409 when the booking is cancelled, a trip has left or is closed, the seat is taken, or a paid booking would change tariff.
  async updateReservation(id: number, change: ReservationChange): Promise<void> {
    await wait(400);
    mockAuth();
    const list = readMock();
    const r = list.find((x) => x.id === id);
    if (!r) {throw new ApiError(404);}
    const current = findTrip(r.horaire_id);
    const trip = findTrip(change.horaire_id ?? r.horaire_id);
    const seat = change.numero_place ?? r.numero_place;
    if (!Number.isInteger(seat) || seat < 1 || seat > CAPACITY[trip.type]) {throw new ApiError(400);}
    const moved = trip.id !== r.horaire_id || seat !== r.numero_place;
    if (r.statut === "annulee" || left(current) || left(trip) || trip.statut !== "planifie" || (moved && takenOf(trip).includes(seat)) || (r.paid && !sameTariff(current.tarif, trip.tarif))) {throw new ApiError(409);}
    r.horaire_id = trip.id;
    r.numero_place = seat;
    r.code = mockCode(r);
    writeMock(list);
  },
  async cancel(id: number): Promise<void> {
    await wait(400);
    mockAuth();
    const list = readMock();
    const r = list.find((x) => x.id === id);
    if (!r) {throw new ApiError(404);}
    if (r.statut === "annulee" || new Date(findTrip(r.horaire_id).date_depart).getTime() <= Date.now()) {throw new ApiError(409);}
    r.statut = "annulee";
    writeMock(list);
  },
  async scan(code: string): Promise<ScanResponse> {
    await wait(500);
    mockAuth();
    const list = readMock();
    const r = list.find((x) => x.code === code);
    if (r) {
      if (r.utilise || r.statut === "annulee") {throw new ApiError(409);}
      r.utilise = true;
      writeMock(list);
      return { valide: true, passager: "Sami Ben Ali", horaire_id: r.horaire_id, numero_place: r.numero_place, date_scan: new Date().toISOString() };
    }
    const fake = parseDemoCode(code);
    if (!fake) {throw new ApiError(404);}
    if (fake.seat === CANCELLED_DEMO_SEAT || demoScanned.has(code)) {throw new ApiError(409);}
    const passenger = demoPassengers(fake.trip).find((p) => p.numero_place === fake.seat);
    if (!passenger) {throw new ApiError(404);}
    demoScanned.add(code);
    return { valide: true, passager: `${passenger.prenom} ${passenger.nom}`, horaire_id: fake.trip, numero_place: fake.seat, date_scan: new Date().toISOString() };
  },
  async passagers(horaireId: number): Promise<Array<Passager>> {
    await wait(300);
    mockAuth();
    const own = readMock()
      .filter((r) => r.horaire_id === horaireId && r.statut === "confirmee")
      .map((r) => ({ reservation_id: r.id, numero_place: r.numero_place, nom: "Ben Ali", prenom: "Sami", telephone: "20123456", embarque: r.utilise }));
    return [...(isDriverTrip(horaireId) ? demoPassengers(horaireId) : otherPassengers(horaireId)), ...own].toSorted((a, b) => a.numero_place - b.numero_place);
  },
  async louages(): Promise<Array<Louage>> {
    await wait(250);
    mockAuth();
    return demoLouages();
  },
  async sendPosition(input: PositionInput): Promise<Position> {
    await wait(100);
    mockAuth();
    if (input.vehicule_id !== DEMO_DRIVER_VEHICLE) {throw new ApiError(403);}
    return { id: Date.now(), ...input, horodatage: new Date().toISOString() };
  },
  async chauffeurHoraires(): Promise<Array<DriverHoraire>> {
    await wait(300);
    mockAuth();
    const result: Array<DriverHoraire> = [];
    for (const t of driverTrips()) {
      const reservations_confirmees = demoPassengers(t.id).length;
      result.push({ ...t, places_libres: CAPACITY[t.type] - reservations_confirmees, reservations_confirmees });
    }
    return result;
  },
};

/* Demo driver data: a few fake passengers per trip, plus one new booking every 30 seconds on the
   driver's next trip, so the 10-second polling has something to find. */
const DEMO_START = Date.now();
interface DemoLouageRoute {
  vehicule_id: number; immatriculation: string; ligne: string; depart: string; arrivee: string; tarif: string;
  places_libres: number; from: [number, number]; to: [number, number]; phase: number;
}
const TUNIS: [number, number] = [36.8065, 10.1815];
const SOUSSE: [number, number] = [35.8256, 10.637];
const SFAX: [number, number] = [34.7406, 10.7603];
const DEMO_LOUAGE_ROUTES: Array<DemoLouageRoute> = [
  { vehicule_id: 201, immatriculation: "201 TU 4101", ligne: "TUN-SOU-LOU", depart: "Tunis", arrivee: "Sousse", tarif: "11.800", places_libres: 5, from: TUNIS, to: SOUSSE, phase: 0.12 },
  { vehicule_id: 202, immatriculation: "202 TU 4102", ligne: "TUN-SOU-LOU", depart: "Tunis", arrivee: "Sousse", tarif: "11.800", places_libres: 0, from: TUNIS, to: SOUSSE, phase: 0.58 },
  { vehicule_id: 203, immatriculation: "203 TU 4103", ligne: "SOU-TUN-LOU", depart: "Sousse", arrivee: "Tunis", tarif: "11.800", places_libres: 2, from: SOUSSE, to: TUNIS, phase: 0.34 },
  { vehicule_id: 204, immatriculation: "204 TU 4104", ligne: "TUN-SFA-LOU", depart: "Tunis", arrivee: "Sfax", tarif: "21.500", places_libres: 7, from: TUNIS, to: SFAX, phase: 0.22 },
  { vehicule_id: 205, immatriculation: "205 TU 4105", ligne: "SFA-TUN-LOU", depart: "Sfax", arrivee: "Tunis", tarif: "21.500", places_libres: 1, from: SFAX, to: TUNIS, phase: 0.67 },
  { vehicule_id: 206, immatriculation: "206 TU 4106", ligne: "SOU-SFA-LOU", depart: "Sousse", arrivee: "Sfax", tarif: "9.900", places_libres: 3, from: SOUSSE, to: SFAX, phase: 0.45 },
];
function demoLouages(): Array<Louage> {
  const elapsed = (Date.now() - DEMO_START) / (2 * 60 * MINUTE);
  return DEMO_LOUAGE_ROUTES.map((route, index) => {
    const progress = (route.phase + elapsed) % 1;
    const wiggle = Math.sin((progress + index) * Math.PI * 2) * 0.0015;
    return {
      vehicule_id: route.vehicule_id, immatriculation: route.immatriculation, ligne: route.ligne,
      depart: route.depart, arrivee: route.arrivee, tarif: route.tarif, places_libres: route.places_libres,
      latitude: route.from[0] + (route.to[0] - route.from[0]) * progress + wiggle,
      longitude: route.from[1] + (route.to[1] - route.from[1]) * progress + wiggle,
      horodatage: new Date().toISOString(),
    };
  });
}
const CANCELLED_DEMO_SEAT = 8;
const demoScanned = new Set<string>();
const FIRST = ["Amira", "Youssef", "Leila", "Karim", "Nour", "Mehdi", "Salma", "Omar"];
const LAST = ["Trabelsi", "Jebali", "Gharbi", "Mansour", "Ayari", "Haddad", "Khelifi", "Saidi"];

const DEMO_DRIVER_VEHICLE = 3;
function driverTrips() {
  return getCatalogue().filter((t) => t.vehicule_id === DEMO_DRIVER_VEHICLE && new Date(t.date_depart).getTime() > Date.now()).slice(0, 5);
}
function demoCode(trip: number, seat: number) {
  return mockCode({ id: trip * 100 + seat, horaire_id: trip, numero_place: seat });
}
function parseDemoCode(code: string) {
  const m = /^RES(\d+)\.HOR(\d+)\.PL(\d+)\.[0-9a-z]{4}$/u.exec(code.trim());
  if (!m) {return null;}
  const trip = Number(m[2]);
  const seat = Number(m[3]);
  return demoCode(trip, seat) === code.trim() ? { trip, seat } : null;
}
const isDriverTrip = (horaireId: number): boolean => driverTrips().some((t) => t.id === horaireId);
const demoPassenger = (horaireId: number, seat: number, i: number, embarque: boolean): Passager => ({
  reservation_id: horaireId * 100 + seat, numero_place: seat,
  nom: LAST[(horaireId + i) % LAST.length] ?? "", prenom: FIRST[(horaireId * 3 + i) % FIRST.length] ?? "",
  telephone: `2${String(1_000_000 + ((horaireId * 7 + i * 131) % 8_999_999)).padStart(7, "0")}`,
  embarque,
});
// Trips of other vehicles: one fake passenger per seat already taken, boarded once the trip has left.
function otherPassengers(horaireId: number): Array<Passager> {
  const trip = getCatalogue().find((t) => t.id === horaireId);
  if (trip === undefined) {throw new ApiError(404);}
  const left = new Date(trip.date_depart).getTime() <= Date.now();
  return [...baseTaken(trip)].map((seat, i) => demoPassenger(horaireId, seat, i, left));
}
function demoPassengers(horaireId: number): Array<Passager> {
  const trips = driverTrips();
  const index = trips.findIndex((t) => t.id === horaireId);
  if (index < 0) {return [];}
  const base = Math.max(1, 4 - index);
  const extra = index === 0 ? Math.floor((Date.now() - DEMO_START) / 30_000) : 0;
  const count = Math.min(7, base + extra);
  return Array.from({ length: count }, (_, i) => {
    const seat = i + 1;
    return demoPassenger(horaireId, seat, i, demoScanned.has(demoCode(horaireId, seat)));
  });
}

export interface DemoScanCodes { valid: string; used: string; cancelled: string; wrongTrip: string | null; invalid: string }
// Demo mode only: sample codes to try on the scan page (valid, used, cancelled, other trip, invalid).
export function demoScanCodes(tripId?: number): DemoScanCodes | null {
  const trips = driverTrips();
  const trip = trips.find((t) => t.id === tripId) ?? trips[0];
  const other = trips.find((t) => t.id !== trip?.id);
  if (!trip) {return null;}
  const usedCode = demoCode(trip.id, 1);
  demoScanned.add(usedCode);
  const free = demoPassengers(trip.id).find((p) => !p.embarque)?.numero_place ?? 2;
  return {
    valid: demoCode(trip.id, free),
    used: usedCode,
    cancelled: demoCode(trip.id, CANCELLED_DEMO_SEAT),
    wrongTrip: other ? demoCode(other.id, 1) : null,
    invalid: "RES0.HOR0.PL0.zzzz",
  };
}

/* ---------- Demo admin data: lines and vehicles match the demo catalogue ---------- */

const fleet = createFleetMock({
  stations: MOCK_STATIONS,
  routes: ROUTES.map(([from, to, type, , , tarif]) => ({ from, to, type, tarif })),
  capacity: CAPACITY,
  trips: getCatalogue,
  bookedTripIds: () => new Set(readMock().filter((r) => r.statut === "confirmee").map((r) => r.horaire_id)),
  guard: () => { mockAuth(); },
  wait,
});
const getLines = fleet.getLines;
const schedules = createScheduleMock({
  trips: getCatalogue, lines: getLines, vehicles: fleet.getVehicles,
  hasBookings: (trip) => takenOf(trip).length > 0,
  withFree,
  created: (id) => { createdTrips.add(id); },
  guard: () => { mockAuth(); },
  wait,
});
const staff = createStaffMock({ vehicles: fleet.getVehicles, otherEmails: ["sami@example.com", "admin@example.com"], guard: () => { mockAuth(); }, wait });
const mechanic = createMechanicMock({ vehicles: fleet.getVehicles, guard: () => { mockAuth(); }, wait });
const reports = createReportMock({ lines: getLines, guard: () => { mockAuth(); }, wait, now: () => Date.now() });

/* ---------- Public API (contract routes only) ---------- */

export const api = {
  register: (input: RegisterInput): Promise<User> =>
    USE_MOCK ? mock.register(input) : request("/auth/register", userSchema, { method: "POST", body: input }),
  login: (email: string, mot_de_passe: string): Promise<LoginResponse> =>
    USE_MOCK ? mock.login(email, mot_de_passe) : request("/auth/login", loginSchema, { method: "POST", body: { email, mot_de_passe } }),
  me: (): Promise<User> => (USE_MOCK ? mock.me() : request("/auth/me", userSchema, { auth: true })),

  stations: (): Promise<Array<Station>> => (USE_MOCK ? mock.stations() : request("/stations", z.array(stationSchema))),
  // No date or type filter on the server: filter on the client.
  horaires: (depart: number, arrivee: number): Promise<Array<Horaire>> =>
    USE_MOCK ? mock.horaires(depart, arrivee) : request(`/horaires?${new URLSearchParams({ depart: String(depart), arrivee: String(arrivee) }).toString()}`, z.array(horaireSchema)),
  places: (horaireId: number): Promise<Places> =>
    USE_MOCK ? mock.places(horaireId) : request(`/reservations/places/${horaireId}`, placesSchema, { auth: true }),
  reserve: (horaire_id: number, numero_place: number): Promise<ReservationCreated> =>
    USE_MOCK ? mock.reserve(horaire_id, numero_place) : request("/reservations", reservationCreatedSchema, { method: "POST", body: { horaire_id, numero_place }, auth: true }),
  pay: (reservation_id: number): Promise<Paiement> =>
    USE_MOCK ? mock.pay(reservation_id) : request("/paiements", paiementSchema, { method: "POST", body: { reservation_id }, auth: true }),
  billet: (reservationId: number): Promise<Billet> =>
    USE_MOCK ? mock.billet(reservationId) : request(`/billets/${reservationId}`, billetSchema, { auth: true }),
  reservations: (): Promise<Array<ReservationItem>> =>
    USE_MOCK ? mock.reservations() : request("/reservations", z.array(reservationItemSchema), { auth: true }),
  // PUT /reservations/:id (passenger): numero_place and/or horaire_id; 409 when the trip is full or has left, or a paid booking would change tariff
  updateReservation: (id: number, change: ReservationChange): Promise<void> =>
    USE_MOCK ? mock.updateReservation(id, change) : requestVoid(`/reservations/${id}`, { method: "PUT", body: change, auth: true }),
  // GET /paiements (passenger): own payments; statut is "valide" or "rembourse"
  paiements: (): Promise<Array<Paiement>> => (USE_MOCK ? mock.paiements() : request("/paiements", z.array(paiementSchema), { auth: true })),
  cancel: (id: number): Promise<void> =>
    USE_MOCK ? mock.cancel(id) : requestVoid(`/reservations/${id}`, { method: "DELETE", auth: true }),

  // TODO: GET /positions/louages (passenger); response shape to confirm with the backend.
  louages: (): Promise<Array<Louage>> =>
    USE_MOCK ? mock.louages() : request("/positions/louages", z.array(louageSchema), { auth: true }),
  // TODO: POST /positions (driver); 201 response shape to confirm with the backend.
  sendPosition: (input: PositionInput): Promise<Position> =>
    USE_MOCK ? mock.sendPosition(input) : request("/positions", positionSchema, { method: "POST", body: input, auth: true }),
  scanTicket: (code: string): Promise<ScanResponse> =>
    USE_MOCK ? mock.scan(code) : request("/billets/scan", scanSchema, { method: "POST", body: { code }, auth: true }),
  passagers: (horaireId: number): Promise<Array<Passager>> =>
    USE_MOCK ? mock.passagers(horaireId) : request(`/admin/horaires/${horaireId}/passagers`, z.array(passagerSchema), { auth: true }),
  // GET /admin/statistiques (admin): booking totals, trips by status and per-line counts
  adminStats: async (): Promise<StatsInput> => {
    if (!USE_MOCK) {return request("/admin/statistiques", statsSchema, { auth: true });}
    await wait(400);
    mockAuth();
    return demoStats(getCatalogue(), getLines(), Date.now());
  },
  // GET /mecanicien/vehicules (mechanic): every vehicle, the ones that are not active first
  mechanicVehicules: (): Promise<Array<MechanicVehicle>> =>
    USE_MOCK ? mechanic.list() : request("/mecanicien/vehicules", z.array(vehiculeSchema), { auth: true }),
  // PUT /mecanicien/vehicules/:id/reparer (mechanic): no body; 409 when the vehicle is already active
  repairVehicule: (id: number): Promise<MechanicVehicle> =>
    USE_MOCK ? mechanic.repair(id) : request(`/mecanicien/vehicules/${id}/reparer`, vehiculeSchema, { method: "PUT", auth: true }),
  // GET /rapports (admin): saved reports. The shape is not documented, so it is read loosely and sorted newest first.
  adminReports: async (): Promise<Array<Report>> =>
    reportsOf(USE_MOCK ? await reports.list() : await request("/rapports", z.unknown(), { auth: true })),
  // POST /rapports (admin): saves a report for a period of reservation dates (Tunisia time). The reply is not documented and is ignored.
  createReport: (period: ReportPeriod): Promise<void> =>
    USE_MOCK ? reports.create(period) : requestVoid("/rapports", { method: "POST", body: period, auth: true }),
  // GET /rapports/:id/export (admin): CSV file (";", UTF-8) fetched with the token, since a plain link cannot send it.
  reportCsv: async (id: number): Promise<Blob> =>
    USE_MOCK ? new Blob([await reports.csv(id)], { type: "text/csv;charset=utf-8" }) : (await sendRaw(`/rapports/${id}/export`, { auth: true })).blob(),
  downloadReport: async (id: number): Promise<void> => { saveBlob(await api.reportCsv(id), reportFileName(id)); },
  // GET /admin/personnel (admin): drivers and mechanics, with the drivers' vehicles
  adminStaff: (): Promise<Array<Staff>> => (USE_MOCK ? staff.list() : request("/admin/personnel", z.array(staffSchema), { auth: true })),
  // POST /admin/personnel (admin): 201 with the user plus mot_de_passe_temporaire, 409 when the email is taken
  createStaff: (input: StaffInput): Promise<StaffCreated> =>
    USE_MOCK ? staff.create(input) : request("/admin/personnel", staffCreatedSchema, { method: "POST", body: input, auth: true }),
  updateStaff: (id: number, change: StaffUpdate): Promise<void> =>
    USE_MOCK ? staff.update(id, change) : requestVoid(`/admin/personnel/${id}`, { method: "PUT", body: change, auth: true }),
  // DELETE /admin/personnel/:id (admin): 204; removes the role, the account stays as a passenger
  removeStaffRole: (id: number): Promise<void> =>
    USE_MOCK ? staff.remove(id) : requestVoid(`/admin/personnel/${id}`, { method: "DELETE", auth: true }),
  // GET /lignes (public): lines with their station names
  adminLignes: (): Promise<Array<Ligne>> => (USE_MOCK ? fleet.lignes() : request("/lignes", z.array(ligneSchema))),
  createLigne: (input: LigneInput): Promise<Ligne> =>
    USE_MOCK ? fleet.saveLigne(input) : request("/lignes", ligneSchema, { method: "POST", body: input, auth: true }),
  updateLigne: (id: number, input: LigneInput): Promise<Ligne> =>
    USE_MOCK ? fleet.saveLigne(input, id) : request(`/lignes/${id}`, ligneSchema, { method: "PUT", body: input, auth: true }),
  // 409 when a trip of the line has bookings
  deleteLigne: (id: number): Promise<void> =>
    USE_MOCK ? fleet.deleteLigne(id) : requestVoid(`/lignes/${id}`, { method: "DELETE", auth: true }),
  adminVehicules: (): Promise<Array<Vehicule>> =>
    USE_MOCK ? fleet.vehicules() : request("/vehicules", z.array(vehiculeSchema), { auth: true }),
  // POST /vehicules takes no statut: a new vehicle starts active
  createVehicule: ({ statut: _statut, ...body }: VehiculeInput): Promise<Vehicule> =>
    USE_MOCK ? fleet.saveVehicule({ ...body, statut: "actif" }) : request("/vehicules", vehiculeSchema, { method: "POST", body, auth: true }),
  // PUT /vehicules/:id takes all fields, statut included
  updateVehicule: (id: number, input: VehiculeInput): Promise<Vehicule> =>
    USE_MOCK ? fleet.saveVehicule(input, id) : request(`/vehicules/${id}`, vehiculeSchema, { method: "PUT", body: input, auth: true }),
  // 409 when a schedule uses the vehicle
  deleteVehicule: (id: number): Promise<void> =>
    USE_MOCK ? fleet.deleteVehicule(id) : requestVoid(`/vehicules/${id}`, { method: "DELETE", auth: true }),
  setVehiculeStatut: (id: number, statut: "en_panne" | "actif"): Promise<Vehicule> =>
    USE_MOCK ? fleet.setStatut(id, statut) : request(`/admin/vehicules/${id}/statut`, vehiculeSchema, { method: "PUT", body: { statut }, auth: true }),
  assignDriver: (vehiculeId: number, email: string): Promise<void> =>
    USE_MOCK ? fleet.assignDriver(vehiculeId, email) : requestVoid(`/positions/affectation/${vehiculeId}`, { method: "PUT", body: { email }, auth: true }),
  // GET /horaires (public, no filter): every schedule, dates in UTC
  adminHoraires: (): Promise<Array<Horaire>> => (USE_MOCK ? schedules.list() : request("/horaires", z.array(horaireSchema))),
  // POST /horaires (admin): dates carry the +01:00 offset
  createHoraire: (input: AdminHoraireInput): Promise<void> =>
    USE_MOCK ? schedules.create(input) : requestVoid("/horaires", { method: "POST", body: input, auth: true }),
  // PUT /horaires/:id (admin): date_depart, date_arrivee and statut are each optional
  updateHoraire: (id: number, change: HoraireUpdate): Promise<void> =>
    USE_MOCK ? schedules.update(id, change) : requestVoid(`/horaires/${id}`, { method: "PUT", body: change, auth: true }),
  // DELETE /horaires/:id (admin): 409 while the trip has reservations
  deleteHoraire: (id: number): Promise<void> =>
    USE_MOCK ? schedules.remove(id) : requestVoid(`/horaires/${id}`, { method: "DELETE", auth: true }),
  // TODO(contract): GET /chauffeur/horaires is NOT in the contract. It is only called when
  // VITE_CHAUFFEUR_HORAIRES=true; until the server has it, the driver pages read GET /horaires
  // (public, every vehicle, no booking count) and keep the trips that are still to run.
  chauffeurHoraires: async (): Promise<Array<DriverHoraire>> => {
    if (USE_MOCK) {return mock.chauffeurHoraires();}
    if (import.meta.env["VITE_CHAUFFEUR_HORAIRES"] === "true") {return request("/chauffeur/horaires", z.array(driverHoraireSchema), { auth: true });}
    return tripsFromTimetable(await request("/horaires", z.array(horaireSchema)), Date.now());
  },
};

// Booking is two calls: POST /reservations then POST /paiements.
// If payment fails, DELETE /reservations/:id so no unpaid booking keeps the seat.
export async function bookAndPay(horaireId: number, seat: number): Promise<ReservationCreated> {
  const reservation = await api.reserve(horaireId, seat);
  try {
    await api.pay(reservation.id);
  } catch (error) {
    await api.cancel(reservation.id).catch(() => {});
    throw error;
  }
  return reservation;
}

// Trips a passenger can see: planned, in the future, sorted by departure.
export function visibleTrips(list: Array<Horaire>, now = Date.now()): Array<Horaire> {
  return list
    .filter((t) => t.statut === "planifie" && new Date(t.date_depart).getTime() > now)
    .toSorted((a, b) => a.date_depart.localeCompare(b.date_depart));
}
