'use client'

import { ApiError, request, USE_MOCK, type Horaire, type TransportType } from './api'
import { tunisDayKey } from './format'
import { getSession } from './session'

export const STATIONS = ['Tunis', 'Sousse', 'Sfax', 'Bizerte', 'Monastir', 'Gabès'] as const

export interface SearchParams {
  depart: string
  arrivee: string
  /** YYYY-MM-DD, Tunisia time. */
  date: string
  type?: TransportType
}

export interface TripSeats {
  capacite: number
  occupees: number[]
}

export interface Reservation {
  id: number
  horaire_id: number
  numero_place: number
  statut: 'confirmee' | 'annulee'
  /** The text inside the QR code, e.g. RES33.HOR12.PL7.xxxx */
  code: string
  horaire: Horaire
}

export type PaymentMethod = 'clictopay' | 'edinar' | 'flouci'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
const CAPACITY: Record<TransportType, number> = { train: 40, bus: 30, louage: 8 }

const wait = (ms = 500) => new Promise((resolve) => setTimeout(resolve, ms))

/* ---------- Demo catalogue: 7 days of trips, both directions ---------- */

interface Route {
  from: string
  to: string
  type: TransportType
  hours: number[]
  duration: number
  tarif: string
}

const ROUTES: Route[] = [
  { from: 'Tunis', to: 'Sousse', type: 'train', hours: [7, 12, 17], duration: 2.25, tarif: '9.500' },
  { from: 'Tunis', to: 'Sousse', type: 'bus', hours: [6, 9, 15], duration: 2.5, tarif: '10.200' },
  { from: 'Tunis', to: 'Sousse', type: 'louage', hours: [8, 10, 14, 16], duration: 2, tarif: '11.800' },
  { from: 'Tunis', to: 'Sfax', type: 'train', hours: [6, 13, 18], duration: 4.5, tarif: '18.700' },
  { from: 'Tunis', to: 'Sfax', type: 'bus', hours: [7, 14], duration: 5, tarif: '17.000' },
  { from: 'Tunis', to: 'Sfax', type: 'louage', hours: [8, 12], duration: 3.5, tarif: '21.500' },
  { from: 'Tunis', to: 'Bizerte', type: 'bus', hours: [7, 11, 16], duration: 1.5, tarif: '4.000' },
  { from: 'Tunis', to: 'Bizerte', type: 'louage', hours: [8, 13], duration: 1.25, tarif: '6.400' },
  { from: 'Sousse', to: 'Sfax', type: 'bus', hours: [8, 15], duration: 2, tarif: '8.000' },
  { from: 'Sousse', to: 'Sfax', type: 'louage', hours: [9, 11, 17], duration: 1.75, tarif: '9.900' },
  { from: 'Sousse', to: 'Monastir', type: 'train', hours: [7, 9, 15], duration: 0.5, tarif: '1.500' },
  { from: 'Sfax', to: 'Gabès', type: 'louage', hours: [8, 12, 16], duration: 2, tarif: '14.000' },
]

let catalogue: Horaire[] | null = null

function getCatalogue(): Horaire[] {
  if (catalogue) return catalogue
  const list: Horaire[] = []
  let id = 1000
  for (let d = 0; d < 7; d++) {
    const day = tunisDayKey(Date.now() + d * DAY)
    ROUTES.forEach((route, index) => {
      for (const [from, to] of [
        [route.from, route.to],
        [route.to, route.from],
      ]) {
        for (const hour of route.hours) {
          // Tunisia is UTC+1 all year.
          const start = new Date(`${day}T${String(hour).padStart(2, '0')}:00:00+01:00`)
          list.push({
            id: id++,
            ligne_id: index + 1,
            vehicule_id: index + 1,
            date_depart: start.toISOString(),
            date_arrivee: new Date(start.getTime() + route.duration * 60 * MINUTE).toISOString(),
            places_libres: 0,
            statut: 'planifie',
            ligne: `${from.slice(0, 3)}-${to.slice(0, 3)}-${route.type.slice(0, 3)}`.toUpperCase(),
            type: route.type,
            tarif: route.tarif,
            depart: from,
            arrivee: to,
          })
        }
      }
    })
  }
  catalogue = list
  return list
}

/** Seats already taken by other (fake) passengers, the same every time for a given trip. */
function baseOccupied(trip: Horaire): number[] {
  const capacity = CAPACITY[trip.type]
  const count = Math.floor((((trip.id * 37) % 100) / 100) * capacity * 0.8)
  const seats = new Set<number>()
  let n = trip.id
  while (seats.size < count) {
    n = (n * 16807) % 2147483647
    seats.add((n % capacity) + 1)
  }
  return [...seats]
}

const BOOKINGS_KEY = 'yalla.demo.bookings'

function readBookings(): Reservation[] {
  try {
    const raw = window.sessionStorage.getItem(BOOKINGS_KEY)
    return raw ? (JSON.parse(raw) as Reservation[]) : []
  } catch {
    return []
  }
}

function writeBookings(list: Reservation[]) {
  window.sessionStorage.setItem(BOOKINGS_KEY, JSON.stringify(list))
}

function occupiedOf(trip: Horaire): number[] {
  const mine = readBookings()
    .filter((b) => b.horaire_id === trip.id && b.statut === 'confirmee')
    .map((b) => b.numero_place)
  return [...new Set([...baseOccupied(trip), ...mine])]
}

function withSeats(trip: Horaire): Horaire {
  return { ...trip, places_libres: CAPACITY[trip.type] - occupiedOf(trip).length }
}

function findTrip(id: number): Horaire {
  const trip = getCatalogue().find((t) => t.id === id)
  if (!trip) throw new ApiError(404)
  return trip
}

function requireSession() {
  if (!getSession()) throw new ApiError(401)
}

function ticketCode(reservationId: number, tripId: number, seat: number) {
  const suffix = ((reservationId * 7919 + tripId) % 1_679_616).toString(36).padStart(4, '0')
  return `RES${reservationId}.HOR${tripId}.PL${seat}.${suffix}`
}

const mock = {
  async search(p: SearchParams): Promise<Horaire[]> {
    await wait(600)
    const now = Date.now()
    return getCatalogue()
      .filter(
        (t) =>
          t.depart === p.depart &&
          t.arrivee === p.arrivee &&
          tunisDayKey(t.date_depart) === p.date &&
          (!p.type || t.type === p.type) &&
          new Date(t.date_depart).getTime() > now,
      )
      .map(withSeats)
      .sort((a, b) => a.date_depart.localeCompare(b.date_depart))
  },

  async trip(id: number): Promise<Horaire> {
    await wait(300)
    return withSeats(findTrip(id))
  },

  async seats(id: number): Promise<TripSeats> {
    await wait(200)
    const trip = findTrip(id)
    return { capacite: CAPACITY[trip.type], occupees: occupiedOf(trip) }
  },

  async book(horaire_id: number, numero_place: number): Promise<Reservation> {
    await wait(700)
    requireSession()
    const trip = findTrip(horaire_id)
    if (!Number.isInteger(numero_place) || numero_place < 1 || numero_place > CAPACITY[trip.type]) {
      throw new ApiError(400)
    }
    if (new Date(trip.date_depart).getTime() <= Date.now()) throw new ApiError(409)
    if (occupiedOf(trip).includes(numero_place)) throw new ApiError(409)
    const list = readBookings()
    const id = list.reduce((max, b) => Math.max(max, b.id), 5000) + 1
    const reservation: Reservation = {
      id,
      horaire_id,
      numero_place,
      statut: 'confirmee',
      code: ticketCode(id, horaire_id, numero_place),
      horaire: trip,
    }
    writeBookings([...list, reservation])
    return reservation
  },

  async mine(): Promise<Reservation[]> {
    await wait(400)
    requireSession()
    return readBookings().sort((a, b) => a.horaire.date_depart.localeCompare(b.horaire.date_depart))
  },

  async cancel(id: number): Promise<void> {
    await wait(500)
    requireSession()
    const list = readBookings()
    const booking = list.find((b) => b.id === id)
    if (!booking) throw new ApiError(404)
    if (booking.statut === 'annulee' || new Date(booking.horaire.date_depart).getTime() <= Date.now()) {
      throw new ApiError(409)
    }
    writeBookings(list.map((b) => (b.id === id ? { ...b, statut: 'annulee' as const } : b)))
  },
}

/**
 * Online payment is simulated on purpose (real gateways take a commission).
 * Replace this one function when a real gateway is plugged in.
 */
export async function simulatePayment(_method: PaymentMethod): Promise<void> {
  await wait(1200)
}

/*
 * TODO: the real-mode routes below are my best guess. Rename them to match your Express routes,
 * and adapt the response shapes in the types above if your backend returns different fields.
 */
export const passengerApi = {
  search(p: SearchParams): Promise<Horaire[]> {
    if (USE_MOCK) return mock.search(p)
    const query = new URLSearchParams({ depart: p.depart, arrivee: p.arrivee, date: p.date })
    if (p.type) query.set('type', p.type)
    return request(`/horaires?${query}`, { auth: true })
  },

  trip(id: number): Promise<Horaire> {
    return USE_MOCK ? mock.trip(id) : request(`/horaires/${id}`, { auth: true })
  },

  seats(id: number): Promise<TripSeats> {
    return USE_MOCK ? mock.seats(id) : request(`/horaires/${id}/places`, { auth: true })
  },

  book(horaire_id: number, numero_place: number): Promise<Reservation> {
    return USE_MOCK
      ? mock.book(horaire_id, numero_place)
      : request('/reservations', { method: 'POST', body: { horaire_id, numero_place }, auth: true })
  },

  mine(): Promise<Reservation[]> {
    return USE_MOCK ? mock.mine() : request('/reservations/mes', { auth: true })
  },

  cancel(id: number): Promise<void> {
    return USE_MOCK ? mock.cancel(id) : request(`/reservations/${id}`, { method: 'DELETE', auth: true })
  },
}
