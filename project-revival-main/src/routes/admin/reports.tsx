import { useState } from "react";
import type { SubmitEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Eye, FileText, Info } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import { hasErrors } from "@/lib/yalla/admin";
import { formatDate, formatTime } from "@/lib/yalla/format";
import { validatePeriod } from "@/lib/yalla/reports";
import type { PeriodErrors, Report, ReportPeriod } from "@/lib/yalla/reports";
import { ReportPreviewDialog } from "@/components/yalla/report-preview";
import { TextField } from "@/components/yalla/fields";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/yalla/bits";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/yalla/i18n";

export const Route = createFileRoute("/admin/reports")({ component: ReportsPage });

function ReportsPage() {
  const t = useT();
  const a = t.admin.reports;
  const queryClient = useQueryClient();
  const reports = useQuery({ queryKey: ["admin", "rapports"], queryFn: () => api.adminReports() });
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [errors, setErrors] = useState<PeriodErrors>({});
  const [formError, setFormError] = useState("");
  const [previewing, setPreviewing] = useState<Report | null>(null);

  const generate = useMutation({
    mutationFn: (period: ReportPeriod) => api.createReport(period),
    onSuccess: () => { toast.success(a.generated); void queryClient.invalidateQueries({ queryKey: ["admin", "rapports"] }); },
    onError: (error) => { setFormError(errorMessage(error, t)); },
  });
  const download = useMutation({
    mutationFn: (id: number) => api.downloadReport(id),
    onSuccess: () => { toast.success(a.downloaded); },
    onError: (error) => { toast.error(errorMessage(error, t)); },
  });

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    setFormError("");
    const next = validatePeriod(from, to);
    setErrors(next);
    if (!hasErrors(next)) {generate.mutate({ date_debut: from, date_fin: to });}
  }
  const periodOf = (report: Report): string =>
    report.from === null || report.to === null ? a.unknownDate : `${formatDate(report.from)} – ${formatDate(report.to)}`;
  const toError = errors.to === true ? a.errors.to : errors.order === true ? a.errors.order : undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-black text-ink">{a.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{a.intro}</p>
      </div>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4 rounded-3xl border-2 border-asphalt bg-card p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label={a.from} type="date" value={from} max={to === "" ? undefined : to} onChange={(e) => { setFrom(e.target.value); }} error={errors.from === true ? a.errors.from : undefined} />
          <TextField label={a.to} type="date" value={to} min={from === "" ? undefined : from} onChange={(e) => { setTo(e.target.value); }} error={toError} />
        </div>
        <p className="text-sm text-muted-foreground">{a.periodHint}</p>
        {formError !== "" && <p role="alert" className="text-sm font-bold text-destructive">{formError}</p>}
        <div className="flex justify-end">
          <Button type="submit" disabled={generate.isPending}><FileText aria-hidden="true" />{generate.isPending ? a.generating : a.generate}</Button>
        </div>
      </form>
      <section className="space-y-3" aria-labelledby="reports-list">
        <h2 id="reports-list" className="text-xl font-black text-ink">{a.listTitle}</h2>
        {reports.isPending && <LoadingBlock />}
        {reports.isError && <ErrorBlock message={errorMessage(reports.error, t)} onRetry={() => void reports.refetch()} />}
        {reports.isSuccess && reports.data.length === 0 && <EmptyBlock icon={<FileText className="size-8" />} title={a.empty} text={a.emptyText} />}
        {reports.isSuccess && reports.data.length > 0 && (
          <>
            <ul className="space-y-3">
              {reports.data.map((report) => (
                <li key={report.id} className="grid gap-3 rounded-3xl border-2 border-asphalt bg-card p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="font-black text-ink">{`${a.report} ${report.id}`}</p>
                    <p className="text-sm text-ink"><span className="font-bold">{a.period}:</span> {periodOf(report)}</p>
                    <p className="text-sm text-muted-foreground">
                      {a.created}: {report.createdAt === null ? a.unknownDate : `${formatDate(report.createdAt)}, ${formatTime(report.createdAt)}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => { setPreviewing(report); }} aria-label={`${a.preview} · ${a.report} ${report.id}`}>
                      <Eye aria-hidden="true" />{a.preview}
                    </Button>
                    <Button variant="outline" size="sm" disabled={download.isPending} onClick={() => { download.mutate(report.id); }} aria-label={`${a.download} · ${a.report} ${report.id}`}>
                      <Download aria-hidden="true" />{a.download}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
            <p className="flex items-start gap-2 rounded-2xl bg-yalla-tint px-4 py-3 text-sm text-ink">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {a.excelHint}
            </p>
          </>
        )}
      </section>
      {previewing !== null && <ReportPreviewDialog key={previewing.id} report={previewing} period={periodOf(previewing)} onClose={() => { setPreviewing(null); }} />}
    </div>
  );
}
