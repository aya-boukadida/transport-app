import { afterEach, describe, expect, it, vi } from "vitest";
import { api, bookAndPay, visibleTrips, type Horaire } from "@/lib/api";

const trip = (id: number, inMs: number, statut = "planifie"): Horaire => ({
  id, ligne_id: 1, vehicule_id: 1, date_depart: new Date(1_000_000 + inMs).toISOString(), date_arrivee: new Date(2_000_000 + inMs).toISOString(),
  places_libres: 3, statut, ligne: "TUN-SOU-BUS", type: "bus", tarif: "12.500", depart: "Tunis", arrivee: "Sousse",
});

afterEach(() => vi.restoreAllMocks());

describe("contract rules", () => {
  it("shows only planned future trips, sorted by departure", () => {
    const list = [trip(2, 5000), trip(1, -1), trip(3, 1000), trip(4, 9000, "annule")];
    expect(visibleTrips(list, 1_000_000).map((t) => t.id)).toEqual([3, 2]);
  });

  it("cancels the reservation when payment fails", async () => {
    vi.spyOn(api, "reserve").mockResolvedValue({ id: 33, utilisateur_id: 1, horaire_id: 12, numero_place: 7, date_reservation: "", statut: "confirmee" });
    vi.spyOn(api, "pay").mockRejectedValue(new Error("payment failed"));
    const cancel = vi.spyOn(api, "cancel").mockResolvedValue();
    await expect(bookAndPay(12, 7)).rejects.toThrow("payment failed");
    expect(cancel).toHaveBeenCalledWith(33);
  });

  it("reserves the chosen seat exactly once and sends no card data", async () => {
    const reserve = vi.spyOn(api, "reserve").mockResolvedValue({ id: 33, utilisateur_id: 1, horaire_id: 12, numero_place: 7, date_reservation: "", statut: "confirmee" });
    const pay = vi.spyOn(api, "pay").mockResolvedValue({ id: 3, reservation_id: 33, montant: "10.200", methode: "simule", statut: "valide", date_paiement: "" });
    await bookAndPay(12, 7);
    expect(reserve).toHaveBeenCalledTimes(1);
    expect(reserve).toHaveBeenCalledWith(12, 7);
    expect(pay).toHaveBeenCalledTimes(1);
    expect(pay).toHaveBeenCalledWith(33);
  });
});
