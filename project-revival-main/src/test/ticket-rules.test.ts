import { describe, expect, it } from "vitest";
import { canMoveTo, newestFirst, paymentState, sameTariff } from "@/lib/yalla/tickets";

const pay = (id: number, reservation_id: number, statut: string, date_paiement = "2026-12-01T10:00:00Z") =>
  ({ id, reservation_id, montant: "9.500", methode: "simule", statut, date_paiement });

describe("ticket payment badge", () => {
  it("is unpaid when the booking has no payment", () => { expect(paymentState(7, [pay(1, 8, "valide")])).toBe("unpaid"); });
  it("is paid when the booking has a valid payment", () => { expect(paymentState(7, [pay(1, 7, "valide")])).toBe("paid"); });
  it("is refunded when its payment was refunded", () => { expect(paymentState(7, [pay(1, 7, "rembourse")])).toBe("refunded"); });
  it("stays paid when an older payment was refunded and a newer one is valid", () => {
    expect(paymentState(7, [pay(1, 7, "rembourse"), pay(2, 7, "valide")])).toBe("paid");
  });
});

describe("changing trip", () => {
  it("a paid booking cannot move to a trip with a different tariff", () => {
    expect(canMoveTo("paid", "9.500", "10.200")).toBe(false);
    expect(canMoveTo("paid", "9.500", "9.5")).toBe(true);
  });
  it("an unpaid booking can move to any tariff", () => { expect(canMoveTo("unpaid", "9.500", "10.200")).toBe(true); });
  it("compares tariffs as amounts", () => { expect(sameTariff("12.500", "12.5")).toBe(true); });
});

describe("payments list", () => {
  it("shows the newest payment first", () => {
    expect(newestFirst([pay(1, 7, "valide", "2026-12-01T10:00:00Z"), pay(2, 8, "valide", "2026-12-03T10:00:00Z")]).map((p) => p.id)).toEqual([2, 1]);
  });
});
