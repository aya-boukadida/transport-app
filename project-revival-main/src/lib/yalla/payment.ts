export type PaymentMethod = "clictopay" | "edinar" | "flouci" | "international";
export interface PaymentFields { name: string; number: string; expiry: string; cvv: string; phone: string }
export type PaymentErrors = Partial<Record<keyof PaymentFields, boolean>>;
export const emptyPaymentFields = (): PaymentFields => ({ name: "", number: "", expiry: "", cvv: "", phone: "" });
export const PAYMENT_DELAY = 1500;
export function spaceCardNumber(value: string) {
  return value.replace(/\D/g, "").slice(0, 19).replace(/(.{4})/g, "$1 ").trim();
}
export function validCardNumber(value: string) {
  const digits = value.replace(/ /g, "");
  if (!/^\d{13,19}$/.test(digits) || /^0+$/.test(digits)) return false;
  let sum = 0;
  for (let i = digits.length - 1, double = false; i >= 0; i--, double = !double) {
    let digit = Number(digits.charAt(i));
    if (double) { digit *= 2; if (digit > 9) digit -= 9; }
    sum += digit;
  }
  return sum % 10 === 0;
}
export function validExpiry(value: string, now = new Date()) {
  if (!/^\d{2}\/\d{2}$/.test(value)) return false;
  const month = Number(value.slice(0, 2));
  const year = 2000 + Number(value.slice(3));
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Africa/Tunis", year: "numeric", month: "numeric" }).formatToParts(now);
  const currentYear = Number(parts.find((part) => part.type === "year")?.value);
  const currentMonth = Number(parts.find((part) => part.type === "month")?.value);
  return month >= 1 && month <= 12 && (year > currentYear || (year === currentYear && month >= currentMonth));
}
export function validatePayment(method: PaymentMethod, fields: PaymentFields, now = new Date()): PaymentErrors {
  if (method === "flouci") return /^\d{8}$/.test(fields.phone) ? {} : { phone: true };
  return {
    ...(!fields.name.trim() ? { name: true } : {}),
    ...(!validCardNumber(fields.number) ? { number: true } : {}),
    ...(!validExpiry(fields.expiry, now) ? { expiry: true } : {}),
    ...(!/^\d{3}$/.test(fields.cvv) ? { cvv: true } : {}),
  };
}