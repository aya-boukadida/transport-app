import { describe, expect, it } from "vitest";
import { emptyPaymentFields, PAYMENT_DELAY, spaceCardNumber, validCardNumber, validExpiry, validatePayment } from "@/lib/yalla/payment";

const now = new Date("2026-12-04T13:48:00Z");
const valid = { name: "Test Passenger", number: "4242 4242 4242 4242", expiry: "12/27", cvv: "123", phone: "20123456" };
describe("simulated payment input rules", () => {
  it("auto-spaces card digits in groups of four", () => expect(spaceCardNumber("4242424242424242")).toBe("4242 4242 4242 4242"));
  it("accepts 4242 test cards and rejects a failed Luhn check", () => {
    expect(validCardNumber("4242 4242 4242 4242")).toBe(true);
    expect(validCardNumber("4242 4242 4242 4243")).toBe(false);
  });
  it("requires a name on card", () => expect(validatePayment("clictopay", { ...valid, name: " " }, now)).toEqual({ name: true }));
  it("expiry must not be in the past", () => {
    expect(validExpiry("11/26", now)).toBe(false);
    expect(validExpiry("12/26", now)).toBe(true);
    expect(validExpiry("01/27", now)).toBe(true);
    expect(validExpiry("13/27", now)).toBe(false);
  });
  it("CVV requires exactly three digits", () => {
    expect(validatePayment("edinar", { ...valid, cvv: "12" }, now)).toEqual({ cvv: true });
    expect(validatePayment("edinar", { ...valid, cvv: "1234" }, now)).toEqual({ cvv: true });
    expect(validatePayment("edinar", valid, now)).toEqual({});
  });
  it("Flouci requires only an eight-digit phone", () => {
    expect(validatePayment("flouci", { ...emptyPaymentFields(), phone: "20123456" }, now)).toEqual({});
    expect(validatePayment("flouci", { ...emptyPaymentFields(), phone: "2012345" }, now)).toEqual({ phone: true });
    expect(validatePayment("flouci", { ...emptyPaymentFields(), phone: "201234567" }, now)).toEqual({ phone: true });
  });
  it("accepts the same valid card with all three card methods", () => {
    for (const method of ["clictopay", "edinar", "international"] as const) expect(validatePayment(method, valid, now)).toEqual({});
  });
  it("simulated payment waits 1.5 seconds", () => expect(PAYMENT_DELAY).toBe(1500));
});