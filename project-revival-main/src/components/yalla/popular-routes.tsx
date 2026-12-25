import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { TransportIcon, TripRoute } from "./bits";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { POPULAR_ROUTES, routeSummary, stationFor } from "@/lib/yalla/popular";
import { useT } from "@/lib/yalla/i18n";

function PopularCard({ from, to }: { from: string; to: string }) {
  const t = useT();
  const stations = useQuery({ queryKey: ["stations"], queryFn: () => api.stations(), staleTime: 3_600_000 });
  const departure = stationFor(stations.data ?? [], from);
  const arrival = stationFor(stations.data ?? [], to);
  const trips = useQuery({ queryKey: ["horaires", departure?.id, arrival?.id], queryFn: () => api.horaires(departure?.id ?? 0, arrival?.id ?? 0), enabled: !!departure && !!arrival });
  const summary = routeSummary(trips.data ?? []);
  return <li className="w-64 shrink-0 snap-start sm:w-auto">
    <Link to="/where" search={{ from, to }} className="flex h-full min-h-36 flex-col gap-4 rounded-2xl border-2 border-road/15 bg-card p-5 text-road transition-colors hover:border-road focus-visible:outline-2 focus-visible:outline-road">
      <TripRoute from={from} to={to} className="text-lg font-extrabold" />
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <span className="flex min-w-0 gap-2">{summary.types.map((type) => <span key={type} title={t.transport[type]} aria-label={t.transport[type]}><TransportIcon type={type} className="size-5" /></span>)}</span>
        <ArrowRight className="size-5 shrink-0 rtl:rotate-180" aria-hidden="true" />
      </div>
      <span className="text-sm font-bold text-ink">{summary.price ? t.landing.fromPrice(summary.price) : trips.isFetching || stations.isPending ? t.common.loading : trips.error || stations.error ? t.landing.checkTimes : t.landing.routeUnavailable}</span>
    </Link>
    {(trips.error || stations.error) && <Button variant="ghost" size="sm" onClick={() => { void stations.refetch(); void trips.refetch(); }}>{t.driver.retry}</Button>}
  </li>;
}

export function PopularRoutes() {
  const t = useT();
  return <section aria-labelledby="popular-title" className="relative z-10 mx-auto w-full max-w-4xl px-6 pb-4">
    <h2 id="popular-title" className="mb-5 text-2xl font-black text-road">{t.landing.popularRoutes}</h2>
    <ul className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 sm:grid sm:grid-cols-3 sm:overflow-visible">{POPULAR_ROUTES.map(([from, to]) => <PopularCard key={`${from}-${to}`} from={from} to={to} />)}</ul>
  </section>;
}