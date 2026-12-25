// Pure rules for the passenger's tickets and payments.
import type { Paiement } from "../api-schemas";

export type PaymentState = "paid" | "unpaid" | "refunded";
export interface ReservationChange { numero_place?: number; horaire_id?: number }

// A booking is paid while it has a valid payment; refunded when its only payments were refunded; else unpaid.
export function paymentState(reservationId: number, payments: ReadonlyArray<Paiement>): PaymentState {
  const own = payments.filter((p) => p.reservation_id === reservationId);
  if (own.some((p) => p.statut === "valide")) {return "paid";}
  return own.some((p) => p.statut === "rembourse") ? "refunded" : "unpaid";
}
// A paid booking can only move to a trip with the same tariff ("9.500" equals "9.5").
export function sameTariff(a: string, b: string): boolean {
  return Number(a) === Number(b);
}
export function canMoveTo(state: PaymentState, currentTarif: string, newTarif: string): boolean {
  return state !== "paid" || sameTariff(currentTarif, newTarif);
}
export function newestFirst(payments: ReadonlyArray<Paiement>): Array<Paiement> {
  return payments.toSorted((a, b) => b.date_paiement.localeCompare(a.date_paiement) || b.id - a.id);
}
