import { pageHead } from "@/lib/yalla/locale";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { SearchX } from "lucide-react";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/yalla/bits";
import { SearchForm, type SearchParams } from "@/components/yalla/search-form";
import { TripResultCard } from "@/components/yalla/trip-result-card";
import { api, errorMessage, visibleTrips } from "@/lib/api";
import { tunisDayKey } from "@/lib/yalla/format";
import { useT } from "@/lib/yalla/i18n";

export const Route = createFileRoute("/_authenticated/where")({
  validateSearch: (search: Record<string, unknown>): { from?: string; to?: string } => ({
    ...(typeof search["from"] === "string" ? { from: search["from"] } : {}),
    ...(typeof search["to"] === "string" ? { to: search["to"] } : {}),
  }),
  head: () => pageHead("where"),
  component: WherePage,
});

function WherePage() {
  const t = useT();
  const search = Route.useSearch();
  const [params, setParams] = useState<SearchParams | null>(null);
  const stations = useQuery({ queryKey: ["stations"], queryFn: () => api.stations(), staleTime: 3_600_000 });
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["horaires", params?.depart, params?.arrivee],
    queryFn: () => api.horaires(params?.depart ?? 0, params?.arrivee ?? 0),
    enabled: !!params,
  });
  // The API has no date or type filter: filter on the client.
  const trips = data && params
    ? visibleTrips(data).filter((x) => tunisDayKey(x.date_depart) === params.date && (!params.type || x.type === params.type))
    : undefined;

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="text-4xl font-black leading-tight text-road sm:text-5xl">{t.app.whereTitle}</h1>
      {stations.data ? (
        <SearchForm key={`${search.from}-${search.to}`} stations={stations.data} busy={isFetching} onSearch={setParams} initialFrom={search.from ?? ""} initialTo={search.to ?? ""} />
      ) : stations.error ? (
        <ErrorBlock message={errorMessage(stations.error, t)} onRetry={() => void stations.refetch()} />
      ) : (
        <LoadingBlock />
      )}
      {!params ? (
        <p className="text-center text-muted-foreground">{t.passenger.searchHint}</p>
      ) : isFetching && !trips ? (
        <LoadingBlock />
      ) : error && !trips ? (
        <ErrorBlock message={errorMessage(error, t)} onRetry={() => void refetch()} />
      ) : trips && trips.length === 0 ? (
        <EmptyBlock icon={<SearchX className="size-7" aria-hidden="true" />} title={t.passenger.noResults} text={t.passenger.noResultsHint} />
      ) : (
        trips && (
          <section aria-live="polite" className="flex flex-col gap-4">
            <h2 className="text-2xl font-extrabold text-ink">{t.passenger.results(trips.length)}</h2>
            <ul className="flex flex-col gap-4">
              {trips.map((trip) => (
                <li key={trip.id}>
                  <TripResultCard trip={trip} from={params.depart} to={params.arrivee} />
                </li>
              ))}
            </ul>
          </section>
        )
      )}
    </div>
  );
}
