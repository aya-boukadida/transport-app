import { describe, expect, it } from "vitest";
import { parseReportCsv, reportFileName, reportTotals, reportsOf, validatePeriod } from "@/lib/yalla/reports";
import { createReportMock } from "@/lib/api-demo-reports";
import { formatPrice } from "@/lib/yalla/format";

describe("report period", () => {
  it("accepts an end day on or after the start day", () => {
    expect(validatePeriod("2026-11-01", "2026-11-30")).toEqual({});
    expect(validatePeriod("2026-11-01", "2026-11-01")).toEqual({});
  });
  it("refuses an end day before the start day", () => { expect(validatePeriod("2026-11-30", "2026-11-01")).toEqual({ order: true }); });
  it("requires both days", () => { expect(validatePeriod("", "")).toEqual({ from: true, to: true }); });
});

describe("report list", () => {
  it("lists the newest report first", () => {
    const list = reportsOf([
      { id: 1, date_debut: "2026-10-01", date_fin: "2026-10-31", date_creation: "2026-11-01T08:00:00Z" },
      { id: 2, date_debut: "2026-11-01", date_fin: "2026-11-30", date_creation: "2026-12-01T08:00:00Z" },
    ]);
    expect(list.map((r) => r.id)).toEqual([2, 1]);
    expect(list[0]).toMatchObject({ from: "2026-11-01", to: "2026-11-30" });
  });
  it("reads a wrapped list, string ids and timestamps in Tunisia time, and skips items without an id", () => {
    const list = reportsOf({ rapports: [{ id: "7", date_debut: "2026-10-31T23:00:00.000Z" }, { date_debut: "2026-01-01" }] });
    expect(list).toEqual([{ id: 7, from: "2026-11-01", to: null, createdAt: null }]);
  });
  it("gives an empty list for an unknown shape", () => { expect(reportsOf("nope")).toEqual([]); });
});

describe("report CSV", () => {
  const csv = "\uFEFFligne;confirmees;annulees;montant_encaisse\r\nTUN-SOU-BUS;12;2;122.400\r\n\"TUN;SFA\";3;0;56,1\r\n";
  it("reads the semicolon-separated columns", () => {
    expect(parseReportCsv(csv)).toEqual([
      { ligne: "TUN-SOU-BUS", confirmees: 12, annulees: 2, montant: 122.4 },
      { ligne: "TUN;SFA", confirmees: 3, annulees: 0, montant: 56.1 },
    ]);
  });
  it("totals the rows and shows amounts in TND with 3 decimals", () => {
    const totals = reportTotals(parseReportCsv(csv));
    expect(totals).toMatchObject({ confirmees: 15, annulees: 2 });
    expect(formatPrice(totals.montant, "en")).toBe("TND\u00a0178.500");
  });
  it("names the file rapport-<id>.csv", () => { expect(reportFileName(24)).toBe("rapport-24.csv"); });
});

describe("demo reports", () => {
  const line = { id: 1, code: "TUN-SOU-BUS", station_depart_id: 1, station_arrivee_id: 2, type: "bus" as const, tarif: "10.200" };
  const mock = createReportMock({ lines: () => [line], guard: () => undefined, wait: () => Promise.resolve(), now: () => new Date("2026-12-11T10:00:00Z").getTime() });
  it("saves a report and exports the four documented columns", async () => {
    await mock.create({ date_debut: "2026-11-01", date_fin: "2026-11-30" });
    const newest = reportsOf(await mock.list())[0];
    expect(newest).toMatchObject({ from: "2026-11-01", to: "2026-11-30" });
    const text = await mock.csv(newest?.id ?? 0);
    expect(text.split("\n")[0]).toBe("ligne;confirmees;annulees;montant_encaisse");
    expect(parseReportCsv(text)[0]?.ligne).toBe("TUN-SOU-BUS");
  });
  it("refuses a period that ends before it starts", async () => {
    await expect(mock.create({ date_debut: "2026-11-30", date_fin: "2026-11-01" })).rejects.toMatchObject({ status: 400 });
  });
});
