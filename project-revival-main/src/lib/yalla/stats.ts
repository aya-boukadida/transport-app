// Pure stats helpers for /admin/stats, in the shape of GET /admin/statistiques.
export interface StatsBookings { total: number; confirmees: number; annulees: number; taux_annulation?: number | null | undefined }
export interface StatsTrips { statut: string; nombre: number }
export interface StatsLine { code: string; trajets: number; confirmees: number; annulees: number }
export interface StatsInput { reservations: StatsBookings; trajets: Array<StatsTrips>; par_ligne: Array<StatsLine> }
export interface StatsSummary { total: number; confirmed: number; cancelled: number; cancellationRate: number }
export type TripStatus = "planifie" | "en_cours" | "termine" | "annule";
export interface StatusRow { status: TripStatus; count: number }

export const TRIP_STATUSES: ReadonlyArray<TripStatus> = ["planifie", "en_cours", "termine", "annule"];

function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;
}

// The rate is worked out from the counts (cancelled over all bookings), so it is always a percentage.
export function summarize(input: StatsInput): StatsSummary {
  const { total, confirmees, annulees } = input.reservations;
  return { total, confirmed: confirmees, cancelled: annulees, cancellationRate: percent(annulees, total) };
}

// Always the four statuses in the same order; a missing one counts 0, an unknown one is left out.
export function statusRows(input: StatsInput): Array<StatusRow> {
  return TRIP_STATUSES.map((status) => {
    let count = 0;
    for (const t of input.trajets) {if (t.statut === status) {count += t.nombre;}}
    return { status, count };
  });
}

export function isEmpty(input: StatsInput): boolean {
  return input.reservations.total === 0 && statusRows(input).every((r) => r.count === 0) && input.par_ligne.length === 0;
}

function cell(value: string | number): string {
  const s = String(value);
  return /[",\n]/u.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}
export function toCsv(headers: ReadonlyArray<string>, rows: ReadonlyArray<StatsLine>): string {
  const lines = [headers.map((v) => cell(v)).join(",")];
  for (const r of rows) {
    lines.push([r.code, r.trajets, r.confirmees, r.annulees].map((v) => cell(v)).join(","));
  }
  return `${lines.join("\n")}\n`;
}
