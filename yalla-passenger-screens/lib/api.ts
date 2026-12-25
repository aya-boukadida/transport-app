'use client'

import { clearSession, getSession, type Role } from './session'

export type { Role }

export interface LoginInput {
  email: string
  mot_de_passe: string
}

export interface LoginResponse {
  token: string
  role: Role
}

export interface RegisterInput {
  nom: string
  prenom: string
  email: string
  mot_de_passe: string
  telephone?: string
}

export interface User {
  id: number
  nom: string
  prenom: string
  email: string
  role: Role
}

export type TransportType = 'train' | 'bus' | 'louage'

export interface Horaire {
  id: number
  ligne_id: number
  vehicule_id: number
  date_depart: string
  date_arrivee: string
  places_libres: number
  statut: string
  ligne: string
  type: TransportType
  tarif: string
  depart: string
  arrivee: string
}

export interface DriverHoraire extends Horaire {
  reservations_confirmees: number
}

export interface Passager {
  reservation_id: number
  numero_place: number
  nom: string
  prenom: string
  telephone: string
  embarque: boolean
}

export interface ScanResponse {
  valide: boolean
  passager: string
  horaire_id: number
  numero_place: number
  date_scan: string
}

/** Carries only the HTTP status: the server's French `erreur` text is never shown. 0 means no connection. */
export class ApiError extends Error {
  constructor(public readonly status: number) {
    super(`Request failed with status ${status}`)
    this.name = 'ApiError'
  }
}

export const USE_MOCK = process.env.NEXT_PUBLIC_USE_MOCK !== 'false'

export const EXPIRED_LOGIN_URL = '/auth?mode=login&expired=1'

function baseUrl() {
  return process.env.NEXT_PUBLIC_API_URL || `http://${window.location.hostname}:3000`
}

function handleExpiredSession(): never {
  clearSession()
  window.location.assign(EXPIRED_LOGIN_URL)
  throw new ApiError(401)
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  auth?: boolean
}

export async function request<T>(path: string, { method = 'GET', body, auth = false }: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (auth) {
    const session = getSession()
    if (!session) handleExpiredSession()
    headers.Authorization = `Bearer ${session.token}`
  }

  let response: Response
  try {
    response = await fetch(`${baseUrl()}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0)
  }

  if (response.status === 401 && auth) handleExpiredSession()
  if (!response.ok) throw new ApiError(response.status)
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

/* ---------- Demo mode ---------- */

const DEMO_PROFILE_KEY = 'yalla.demo.profile'

function wait(ms = 600) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function demoRole(email: string): Role {
  return email.toLowerCase().includes('driver') ? 'chauffeur' : 'passager'
}

function demoNameFromEmail(email: string) {
  const local = email.split('@')[0] ?? 'friend'
  const first = local.split(/[._-]/)[0] || 'friend'
  return first.charAt(0).toUpperCase() + first.slice(1)
}

function readDemoProfile(): Omit<User, 'role'> | null {
  try {
    const raw = window.sessionStorage.getItem(DEMO_PROFILE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeDemoProfile(profile: Omit<User, 'role'>) {
  window.sessionStorage.setItem(DEMO_PROFILE_KEY, JSON.stringify(profile))
}

/*
 * Demo shortcuts so every message can be previewed:
 * an email containing "locked" returns 429, and signing up with an email containing "taken" returns 409.
 */
const mock = {
  async login({ email, mot_de_passe }: LoginInput): Promise<LoginResponse> {
    await wait()
    if (!email || !mot_de_passe) throw new ApiError(400)
    if (email.toLowerCase().includes('locked')) throw new ApiError(429)
    if (mot_de_passe.length < 8) throw new ApiError(401)

    const existing = readDemoProfile()
    if (!existing || existing.email !== email) {
      writeDemoProfile({ id: 1, nom: 'Ben Ali', prenom: demoNameFromEmail(email), email })
    }
    const random = Math.random().toString(36).slice(2)
    return { token: `demo.${random}`, role: demoRole(email) }
  },

  async register(input: RegisterInput): Promise<User> {
    await wait()
    if (input.email.toLowerCase().includes('taken')) throw new ApiError(409)
    if (input.mot_de_passe.length < 8) throw new ApiError(400)
    const profile = { id: 1, nom: input.nom, prenom: input.prenom, email: input.email }
    writeDemoProfile(profile)
    return { ...profile, role: 'passager' }
  },

  async me(): Promise<User> {
    await wait(300)
    const session = getSession()
    if (!session) handleExpiredSession()
    const profile = readDemoProfile() ?? { id: 1, nom: 'Ben Ali', prenom: 'Sami', email: 'sami@example.com' }
    return { ...profile, role: session.role }
  },
}

/* ---------- Demo mode: driver ---------- */

interface MockBooking {
  reservation_id: number
  horaire_id: number
  numero_place: number
  nom: string
  prenom: string
  telephone: string
  statut: 'confirmee' | 'annulee'
  embarque: boolean
  code: string
}

interface DriverStore {
  trips: Horaire[]
  capacity: number
  bookings: MockBooking[]
  nextReservationId: number
}

const DEMO_CAPACITY = 8
const MINUTE = 60_000
/** A trip that exists but is not on this driver's vehicle, to demo the "wrong trip" answer. */
const OTHER_TRIP_ID = 777

const demoPeople: [string, string, string][] = [
  ['Sami', 'Ben Ali', '20123456'],
  ['Amira', 'Trabelsi', '22456789'],
  ['Youssef', 'Gharbi', '50987654'],
  ['Leila', 'Jendoubi', '98112233'],
  ['Karim', 'Mansour', '21334455'],
  ['Nour', 'Haddad', '55667788'],
  ['Mehdi', 'Bouazizi', '29445566'],
  ['Ines', 'Chaabane', '24778899'],
  ['Omar', 'Sassi', '93221100'],
  ['Salma', 'Ferchichi', '52889900'],
]

function demoTicketCode(reservationId: number, tripId: number, seat: number) {
  const suffix = ((reservationId * 7919 + tripId) % 1_679_616).toString(36).padStart(4, '0')
  return `RES${reservationId}.HOR${tripId}.PL${seat}.${suffix}`
}

let driverStore: DriverStore | null = null

function buildDriverStore(): DriverStore {
  const now = Date.now()
  const trip = (id: number, depart: string, arrivee: string, code: string, inMinutes: number, hours: number, tarif: string): Horaire => {
    const start = Math.ceil((now + inMinutes * MINUTE) / (5 * MINUTE)) * 5 * MINUTE
    return {
      id,
      ligne_id: id - 400,
      vehicule_id: 9,
      date_depart: new Date(start).toISOString(),
      date_arrivee: new Date(start + hours * 60 * MINUTE).toISOString(),
      places_libres: 0,
      statut: 'planifie',
      ligne: code,
      type: 'louage',
      tarif,
      depart,
      arrivee,
    }
  }

  const trips = [
    trip(501, 'Tunis', 'Sousse', 'TUN-SOU-LOU', 20, 2, '11.800'),
    trip(502, 'Sousse', 'Tunis', 'SOU-TUN-LOU', 210, 2, '11.800'),
    trip(503, 'Tunis', 'Bizerte', 'TUN-BIZ-LOU', 420, 1.25, '6.400'),
    trip(504, 'Bizerte', 'Tunis', 'BIZ-TUN-LOU', 1500, 1.25, '6.400'),
    trip(505, 'Tunis', 'Sfax', 'TUN-SFX-LOU', 1800, 3.5, '21.500'),
  ]

  let nextId = 100
  const bookings: MockBooking[] = []
  const add = (tripId: number, seat: number, person: number, extra: Partial<MockBooking> = {}) => {
    const [prenom, nom, telephone] = demoPeople[person % demoPeople.length]
    const reservation_id = nextId++
    bookings.push({
      reservation_id,
      horaire_id: tripId,
      numero_place: seat,
      nom,
      prenom,
      telephone,
      statut: 'confirmee',
      embarque: false,
      code: demoTicketCode(reservation_id, tripId, seat),
      ...extra,
    })
  }

  add(501, 1, 0, { embarque: true })
  add(501, 2, 1, { embarque: true })
  add(501, 4, 2)
  add(501, 5, 3)
  add(501, 7, 4)
  add(501, 6, 5, { statut: 'annulee' })
  add(502, 3, 6)
  add(502, 4, 7)
  add(503, 1, 8)
  add(503, 2, 9)
  add(503, 5, 0)
  add(504, 2, 1)
  for (let seat = 1; seat <= DEMO_CAPACITY; seat++) add(505, seat, seat + 2)
  add(OTHER_TRIP_ID, 2, 3)

  return { trips, capacity: DEMO_CAPACITY, bookings, nextReservationId: nextId }
}

function confirmedOn(store: DriverStore, tripId: number) {
  return store.bookings.filter((b) => b.horaire_id === tripId && b.statut === 'confirmee')
}

/*
 * Demo only: every 30 seconds another "passenger" books a free seat on an upcoming trip,
 * so the driver's 10-second polling has something new to find.
 */
let simulationStarted = false

function startBookingSimulation(store: DriverStore) {
  if (simulationStarted) return
  simulationStarted = true
  window.setInterval(() => {
    const now = Date.now()
    const open = store.trips.filter(
      (t) => new Date(t.date_depart).getTime() > now && confirmedOn(store, t.id).length < store.capacity,
    )
    if (open.length === 0) return
    const target = open[Math.floor(Math.random() * open.length)]
    const taken = new Set(confirmedOn(store, target.id).map((b) => b.numero_place))
    let seat = 1
    while (taken.has(seat)) seat++
    const [prenom, nom, telephone] = demoPeople[Math.floor(Math.random() * demoPeople.length)]
    const reservation_id = store.nextReservationId++
    store.bookings.push({
      reservation_id,
      horaire_id: target.id,
      numero_place: seat,
      nom,
      prenom,
      telephone,
      statut: 'confirmee',
      embarque: false,
      code: demoTicketCode(reservation_id, target.id, seat),
    })
  }, 30_000)
}

function getDriverStore(): DriverStore {
  if (!driverStore) driverStore = buildDriverStore()
  startBookingSimulation(driverStore)
  return driverStore
}

export type DemoTicketKind = 'valid' | 'used' | 'cancelled' | 'wrongTrip' | 'invalid'

/** Sample ticket codes for the scanner in demo mode. Empty when talking to the real API. */
export function getDemoTicketCodes(): { kind: DemoTicketKind; code: string }[] {
  if (!USE_MOCK) return []
  const store = getDriverStore()
  const mine = store.bookings.filter((b) => b.horaire_id !== OTHER_TRIP_ID)
  const pick = (kind: DemoTicketKind, booking?: MockBooking) => (booking ? [{ kind, code: booking.code }] : [])
  return [
    ...pick('valid', mine.find((b) => b.statut === 'confirmee' && !b.embarque)),
    ...pick('used', mine.find((b) => b.embarque)),
    ...pick('cancelled', mine.find((b) => b.statut === 'annulee')),
    ...pick('wrongTrip', store.bookings.find((b) => b.horaire_id === OTHER_TRIP_ID)),
    { kind: 'invalid', code: 'RES999.HOR501.PL8.zzzz' },
  ]
}

const driverMock = {
  async chauffeurHoraires(): Promise<DriverHoraire[]> {
    await wait(500)
    const store = getDriverStore()
    const now = Date.now()
    return store.trips
      .filter((t) => new Date(t.date_depart).getTime() > now)
      .map((t) => {
        const confirmed = confirmedOn(store, t.id).length
        return { ...t, places_libres: store.capacity - confirmed, reservations_confirmees: confirmed }
      })
  },

  async passagers(tripId: number): Promise<Passager[]> {
    await wait(300)
    const store = getDriverStore()
    if (tripId !== OTHER_TRIP_ID && !store.trips.some((t) => t.id === tripId)) throw new ApiError(404)
    return confirmedOn(store, tripId).map(({ reservation_id, numero_place, nom, prenom, telephone, embarque }) => ({
      reservation_id,
      numero_place,
      nom,
      prenom,
      telephone,
      embarque,
    }))
  },

  async scanTicket(code: string): Promise<ScanResponse> {
    await wait(700)
    const store = getDriverStore()
    const booking = store.bookings.find((b) => b.code === code)
    if (!booking) throw new ApiError(404)
    const trip = store.trips.find((t) => t.id === booking.horaire_id)
    if (booking.statut === 'annulee' || booking.embarque || !trip) throw new ApiError(409)
    booking.embarque = true
    return {
      valide: true,
      passager: `${booking.prenom} ${booking.nom}`,
      horaire_id: booking.horaire_id,
      numero_place: booking.numero_place,
      date_scan: new Date().toISOString(),
    }
  },
}

/* ---------- Public API ---------- */

export const api = {
  login(input: LoginInput): Promise<LoginResponse> {
    return USE_MOCK ? mock.login(input) : request('/auth/login', { method: 'POST', body: input })
  },

  register(input: RegisterInput): Promise<User> {
    return USE_MOCK ? mock.register(input) : request('/auth/register', { method: 'POST', body: input })
  },

  me(): Promise<User> {
    return USE_MOCK ? mock.me() : request('/auth/me', { auth: true })
  },

  /** TODO: planned route, not built in the backend yet. Demo mode returns mock data. */
  chauffeurHoraires(): Promise<DriverHoraire[]> {
    return USE_MOCK ? driverMock.chauffeurHoraires() : request('/chauffeur/horaires', { auth: true })
  },

  passagers(tripId: number): Promise<Passager[]> {
    return USE_MOCK ? driverMock.passagers(tripId) : request(`/admin/horaires/${tripId}/passagers`, { auth: true })
  },

  scanTicket(code: string): Promise<ScanResponse> {
    return USE_MOCK
      ? driverMock.scanTicket(code)
      : request('/billets/scan', { method: 'POST', body: { code }, auth: true })
  },
}
