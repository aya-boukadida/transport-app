// Demo-mode reports, in the assumed shapes of POST /rapports, GET /rapports and GET /rapports/:id/export. No network calls here.
import { ApiError } from "./api-error";
import type { Ligne } from "./api-schemas";
import { validatePeriod } from "./yalla/reports";
import type { ReportPeriod } from "./yalla/reports";
import { hasErrors } from "./yalla/admin";

export interface ReportDeps {
  lines: () => ReadonlyArray<Ligne>;
  /** Throws when nobody is signed in. */
  guard: () => void;
  wait: (ms: number) => Promise<void>;
  now: () => number;
}
interface Saved { id: number; date_debut: string; date_fin: string; date_creation: string }
const DAY = 86_400_000;

function daysIn(report: Saved): number {
  return Math.round((new Date(`${report.date_fin}T00:00:00Z`).getTime() - new Date(`${report.date_debut}T00:00:00Z`).getTime()) / DAY) + 1;
}

export function createReportMock(deps: ReportDeps) {
  const saved: Array<Saved> = [];
  let seeded = false;
  // One report for the 30 days before today, so the list is not empty on first visit.
  function all(): Array<Saved> {
    if (!seeded) {
      seeded = true;
      const now = deps.now();
      saved.push({ id: 1, date_debut: new Date(now - 30 * DAY).toISOString().slice(0, 10), date_fin: new Date(now - DAY).toISOString().slice(0, 10), date_creation: new Date(now - DAY).toISOString() });
    }
    return saved;
  }
  return {
    async list(): Promise<Array<Saved>> {
      await deps.wait(300);
      deps.guard();
      return all().map((report) => ({ ...report }));
    },
    // 400 when a day is missing or the end is before the start.
    async create(input: ReportPeriod): Promise<void> {
      await deps.wait(400);
      deps.guard();
      if (hasErrors(validatePeriod(input.date_debut, input.date_fin))) {throw new ApiError(400);}
      const list = all();
      list.push({ id: list.reduce((max, report) => Math.max(max, report.id), 0) + 1, date_debut: input.date_debut, date_fin: input.date_fin, date_creation: new Date(deps.now()).toISOString() });
    },
    // Separator ";", one row per line; the figures grow with the length of the period.
    async csv(id: number): Promise<string> {
      await deps.wait(300);
      deps.guard();
      const report = all().find((item) => item.id === id);
      if (report === undefined) {throw new ApiError(404);}
      const days = daysIn(report);
      const rows = deps.lines().map((line) => {
        const confirmees = days * (2 + ((line.id * 7) % 5));
        const annulees = Math.round(confirmees * 0.06);
        return [line.code, String(confirmees), String(annulees), (confirmees * Number(line.tarif)).toFixed(3)].join(";");
      });
      return ["ligne;confirmees;annulees;montant_encaisse", ...rows].join("\n") + "\n";
    },
  };
}
