import type { JSX } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Download } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { api, errorMessage } from "@/lib/api";
import { isEmpty, statusRows, summarize, toCsv } from "@/lib/yalla/stats";
import type { TripStatus } from "@/lib/yalla/stats";
import { EmptyBlock, ErrorBlock } from "@/components/yalla/bits";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import type { ChartConfig } from "@/components/ui/chart";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/stats")({
  component: StatsPage,
});

const STATUS_COLOR: Record<TripStatus, string> = {
  planifie: "var(--road)", en_cours: "var(--sun)", termine: "var(--valid)", annule: "var(--destructive)",
};
const PANEL = "rounded-3xl border-2 border-asphalt bg-card p-4";

function download(csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "yalla-stats.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function Card({ label, value }: { label: string; value: string }): JSX.Element {
  return (
    <div className="min-w-0 rounded-3xl border-2 border-asphalt bg-card p-4">
      <p className="text-sm font-bold text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-3xl font-black text-ink">{value}</p>
    </div>
  );
}

function StatsSkeleton({ label }: { label: string }): JSX.Element {
  return (
    <div role="status" className="space-y-6">
      <span className="sr-only">{label}</span>
      <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 lg:grid-cols-4">
        {["a", "b", "c", "d"].map((k) => <Skeleton key={k} className="h-24 rounded-3xl motion-reduce:animate-none" />)}
      </div>
      {["e", "f", "g"].map((k) => <Skeleton key={k} className="h-72 rounded-3xl motion-reduce:animate-none" />)}
    </div>
  );
}

function StatsPage() {
  const t = useT();
  const s = t.admin.stats;
  const statusLabel = t.admin.schedules.statuses;
  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: () => api.adminStats() });
  const headers = [s.line, s.trips, s.confirmed, s.cancelled];

  let body: JSX.Element;
  if (stats.isPending) {
    body = <StatsSkeleton label={t.common.loading} />;
  } else if (stats.isError) {
    body = <ErrorBlock message={errorMessage(stats.error, t)} onRetry={() => void stats.refetch()} />;
  } else if (isEmpty(stats.data)) {
    body = <EmptyBlock icon={<BarChart3 className="size-8" />} title={s.empty} text={s.emptyText} />;
  } else {
    const summary = summarize(stats.data);
    const lines = stats.data.par_ligne;
    const statuses = statusRows(stats.data).map((r) => ({ ...r, label: statusLabel[r.status] }));
    const statusConfig: ChartConfig = { count: { label: s.trips } };
    const lineConfig: ChartConfig = {
      confirmees: { label: s.confirmed, color: "var(--road)" },
      annulees: { label: s.cancelled, color: "var(--destructive)" },
    };
    body = (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 lg:grid-cols-4">
          <Card label={s.total} value={String(summary.total)} />
          <Card label={s.confirmed} value={String(summary.confirmed)} />
          <Card label={s.cancelled} value={String(summary.cancelled)} />
          <Card label={s.cancellation} value={`${summary.cancellationRate} %`} />
        </div>
        <section className={PANEL}>
          <h2 className="mb-3 text-xl font-black text-ink">{s.tripsByStatus}</h2>
          <ChartContainer config={statusConfig} className="aspect-auto h-64 w-full" dir="ltr">
            <BarChart data={statuses} margin={{ left: -16, right: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
              <ChartTooltip content={<ChartTooltipContent hideIndicator />} />
              <Bar dataKey="count" isAnimationActive={false} radius={[6, 6, 0, 0]}>
                {statuses.map((r) => <Cell key={r.status} fill={STATUS_COLOR[r.status]} />)}
              </Bar>
            </BarChart>
          </ChartContainer>
        </section>
        {lines.length > 0 && (
          <>
            <section className={PANEL}>
              <h2 className="mb-3 text-xl font-black text-ink">{s.perLine}</h2>
              <ChartContainer config={lineConfig} className="aspect-auto h-72 w-full" dir="ltr">
                <BarChart data={lines} margin={{ left: -16, right: 8 }}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="code" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} interval={0} angle={-35} textAnchor="end" height={60} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar dataKey="confirmees" fill="var(--color-confirmees)" isAnimationActive={false} radius={[6, 6, 0, 0]} />
                  <Bar dataKey="annulees" fill="var(--color-annulees)" isAnimationActive={false} radius={[6, 6, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </section>
            <section className={PANEL}>
              <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <h2 className="min-w-0 truncate text-xl font-black text-ink">{s.table}</h2>
                <Button variant="outline" size="sm" onClick={() => { download(toCsv(headers, lines)); }}>
                  <Download aria-hidden="true" />{s.download}
                </Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[300px] text-sm">
                  <thead>
                    <tr className="border-b-2 border-asphalt text-start text-muted-foreground">
                      {headers.map((h, i) => <th key={h} scope="col" className={cn("py-2 pe-3 font-bold", i > 0 ? "text-end" : "text-start")}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((r) => (
                      <tr key={r.code} className="border-b border-asphalt last:border-0">
                        <td className="py-2 pe-3 font-bold text-ink"><bdi>{r.code}</bdi></td>
                        <td className="py-2 pe-3 text-end">{r.trajets}</td>
                        <td className="py-2 pe-3 text-end">{r.confirmees}</td>
                        <td className="py-2 pe-3 text-end">{r.annulees}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-black text-ink">{s.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{s.intro}</p>
      </div>
      {body}
    </div>
  );
}
