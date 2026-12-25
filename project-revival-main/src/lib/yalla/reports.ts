// Pure rules for /admin/reports: the period form, the loosely read report list and the exported CSV.
import type { FieldErrors } from "./admin";
import { tunisDayKey } from "./format";

export interface ReportPeriod { date_debut: string; date_fin: string }
export interface Report { id: number; from: string | null; to: string | null; createdAt: string | null }
export interface ReportRow { ligne: string; confirmees: number; annulees: number; montant: number }
export type PeriodErrors = FieldErrors<"from" | "to" | "order">;

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/u;
export function reportFileName(id: number): string { return `rapport-${id}.csv`; }

// Both days are required and the end day cannot be before the start day.
export function validatePeriod(from: string, to: string): PeriodErrors {
  const errors: PeriodErrors = {};
  if (!DAY_RE.test(from)) {errors.from = true;}
  if (!DAY_RE.test(to)) {errors.to = true;}
  if (errors.from !== true && errors.to !== true && to < from) {errors.order = true;}
  return errors;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function textOf(item: Record<string, unknown>, names: ReadonlyArray<string>): string | null {
  for (const name of names) {
    const value = item[name];
    if (typeof value === "string" && value !== "") {return value;}
  }
  return null;
}
// A day may arrive as "2026-11-01" or as a full timestamp; a timestamp is read in Tunisia time.
function dayOf(value: string | null): string | null {
  if (value === null) {return null;}
  if (DAY_RE.test(value)) {return value;}
  return Number.isNaN(new Date(value).getTime()) ? null : tunisDayKey(value);
}
function timeOf(report: Report): number {
  const time = report.createdAt === null ? Number.NaN : new Date(report.createdAt).getTime();
  return Number.isNaN(time) ? 0 : time;
}

// GET /rapports is not documented: accept a bare array or an object holding one, keep items that have an id,
// and sort newest first (creation date, then id).
export function reportsOf(raw: unknown): Array<Report> {
  const list = Array.isArray(raw) ? raw : isRecord(raw) ? Object.values(raw).find((value) => Array.isArray(value)) : undefined;
  if (!Array.isArray(list)) {return [];}
  const reports: Array<Report> = [];
  for (const item of list) {
    if (!isRecord(item)) {continue;}
    const id = Number(item["id"]);
    if (item["id"] === null || item["id"] === undefined || item["id"] === "" || !Number.isFinite(id)) {continue;}
    reports.push({
      id,
      from: dayOf(textOf(item, ["date_debut", "debut"])),
      to: dayOf(textOf(item, ["date_fin", "fin"])),
      createdAt: textOf(item, ["date_creation", "date_generation", "created_at", "cree_le"]),
    });
  }
  return reports.toSorted((a, b) => timeOf(b) - timeOf(a) || b.id - a.id);
}

function numberOf(value: string | undefined): number {
  const parsed = Number((value ?? "").trim().replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
}
// Splits one CSV line on ";" and honours "quoted;fields" with "" as an escaped quote.
function cells(line: string): Array<string> {
  const out: Array<string> = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line.charAt(i);
    if (quoted) {
      if (char === '"' && line.charAt(i + 1) === '"') { current += '"'; i++; }
      else if (char === '"') {quoted = false;}
      else {current += char;}
    } else if (char === '"') {quoted = true;}
    else if (char === ";") { out.push(current); current = ""; }
    else {current += char;}
  }
  out.push(current);
  return out;
}
const COLUMNS = ["ligne", "confirmees", "annulees", "montant_encaisse"] as const;

// Reads the export (separator ";", UTF-8, maybe with a BOM). Columns are found by header name, else by position.
export function parseReportCsv(text: string): Array<ReportRow> {
  const lines = text.replace(/^\uFEFF/u, "").split(/\r?\n/u).filter((line) => line.trim() !== "");
  const header = lines[0];
  if (header === undefined) {return [];}
  const names = cells(header).map((name) => name.trim().toLowerCase());
  const hasHeader = names.includes("ligne");
  const at = (name: (typeof COLUMNS)[number]): number => (hasHeader ? names.indexOf(name) : COLUMNS.indexOf(name));
  return (hasHeader ? lines.slice(1) : lines).map((line) => {
    const row = cells(line);
    return { ligne: (row[at("ligne")] ?? "").trim(), confirmees: numberOf(row[at("confirmees")]), annulees: numberOf(row[at("annulees")]), montant: numberOf(row[at("montant_encaisse")]) };
  });
}
export function reportTotals(rows: ReadonlyArray<ReportRow>): { confirmees: number; annulees: number; montant: number } {
  return rows.reduce((sum, row) => ({ confirmees: sum.confirmees + row.confirmees, annulees: sum.annulees + row.annulees, montant: sum.montant + row.montant }), { confirmees: 0, annulees: 0, montant: 0 });
}
