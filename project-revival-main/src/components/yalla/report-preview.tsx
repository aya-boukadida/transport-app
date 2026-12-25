import type { JSX } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, errorMessage } from "@/lib/api";
import { formatNumber, formatPrice } from "@/lib/yalla/format";
import { parseReportCsv, reportTotals } from "@/lib/yalla/reports";
import type { Report } from "@/lib/yalla/reports";
import { ErrorBlock, LoadingBlock } from "@/components/yalla/bits";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/lib/yalla/i18n";

// Mounted only while a report is picked: fetches its CSV export and shows it as a table.
export function ReportPreviewDialog({ report, period, onClose }: { report: Report; period: string; onClose: () => void }): JSX.Element {
  const t = useT();
  const a = t.admin.reports;
  const rows = useQuery({
    queryKey: ["admin", "rapports", report.id, "csv"],
    queryFn: async () => parseReportCsv(await (await api.reportCsv(report.id)).text()),
  });
  const totals = reportTotals(rows.data ?? []);
  const num = "py-2 ps-3 text-end tabular-nums";
  return (
    <Dialog open onOpenChange={(next) => { if (!next) {onClose();} }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black text-ink">{a.previewTitle}</DialogTitle>
          <DialogDescription>{`${a.report} ${report.id} · ${period}`}</DialogDescription>
        </DialogHeader>
        {rows.isPending && <LoadingBlock />}
        {rows.isError && <ErrorBlock message={errorMessage(rows.error, t)} onRetry={() => void rows.refetch()} />}
        {rows.isSuccess && rows.data.length === 0 && <p className="py-6 text-center font-bold text-ink">{a.previewEmpty}</p>}
        {rows.isSuccess && rows.data.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="border-b-2 border-asphalt text-muted-foreground">
                  <th scope="col" className="py-2 text-start font-bold">{a.columns.line}</th>
                  <th scope="col" className={`${num} font-bold`}>{a.columns.confirmed}</th>
                  <th scope="col" className={`${num} font-bold`}>{a.columns.cancelled}</th>
                  <th scope="col" className={`${num} font-bold`}>{a.columns.amount}</th>
                </tr>
              </thead>
              <tbody>
                {rows.data.map((row, index) => (
                  <tr key={`${row.ligne}-${index}`} className="border-b border-asphalt/60">
                    <th scope="row" className="py-2 text-start font-bold text-ink"><bdi>{row.ligne}</bdi></th>
                    <td className={num}>{formatNumber(row.confirmees)}</td>
                    <td className={num}>{formatNumber(row.annulees)}</td>
                    <td className={`${num} whitespace-nowrap`}>{formatPrice(row.montant)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="font-black text-ink">
                  <th scope="row" className="py-2 text-start">{a.total}</th>
                  <td className={num}>{formatNumber(totals.confirmees)}</td>
                  <td className={num}>{formatNumber(totals.annulees)}</td>
                  <td className={`${num} whitespace-nowrap`}>{formatPrice(totals.montant)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
