import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import type { JSX } from "react";
import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CarFront, MapPin } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { Louage } from "@/lib/api";
import { filterLouages, LOUAGE_REFRESH_MS, secondsSince } from "@/lib/yalla/louage";
import type { MapFocus } from "@/lib/yalla/louage";
import { ChoiceField } from "@/components/yalla/fields";
import { EmptyBlock, ErrorBlock, LoadingBlock, SeatsLight, TripRoute } from "@/components/yalla/bits";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

const LouageMap = lazy(async () => {
  const module = await import("@/components/yalla/louage-map");
  return { default: module.LouageMap };
});

export const Route = createFileRoute("/_authenticated/louages")({
  head: () => ({
    meta: [
      { title: "Live louages · Yalla" },
      { name: "description", content: "See live louage positions, routes, prices and free seats across Tunisia." },
      { property: "og:title", content: "Live louages · Yalla" },
      { property: "og:description", content: "See live louage positions, routes, prices and free seats across Tunisia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LouagesPage,
});

function LouageItem({ louage, now, selected, onSelect }: {
  louage: Louage; now: number; selected: boolean; onSelect: () => void;
}): JSX.Element {
  const t = useT();
  const seconds = secondsSince(louage.horodatage, now);
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        onClick={onSelect}
        className={cn(
          "w-full rounded-3xl border-2 border-ink bg-card p-4 text-start shadow-[4px_4px_0_var(--ink)] transition-opacity",
          selected && "border-road ring-4 ring-road/15",
          louage.places_libres === 0 && "bg-muted opacity-60",
        )}
      >
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
          <p className="font-black text-ink">{louage.immatriculation}</p>
          <p className="font-black text-road">{t.passenger.price(louage.tarif)}</p>
        </div>
        <TripRoute from={louage.depart} to={louage.arrivee} className="mt-1 font-bold text-ink" />
        <p className="mt-1 text-sm text-muted-foreground">{louage.ligne}</p>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <SeatsLight seatsLeft={louage.places_libres} />
          <span className="text-xs text-muted-foreground">{t.louages.updated(seconds)}</span>
        </div>
      </button>
    </li>
  );
}

function LouagesPage() {
  const t = useT();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const stations = useQuery({ queryKey: ["stations"], queryFn: () => api.stations(), staleTime: 3_600_000 });
  const louages = useQuery({ queryKey: ["louages"], queryFn: () => api.louages(), refetchInterval: LOUAGE_REFRESH_MS });

  useEffect(() => {
    const interval = window.setInterval(() => { setNow(Date.now()); }, 1000);
    return () => { window.clearInterval(interval); };
  }, []);

  const filtered = useMemo(() => filterLouages(louages.data ?? [], from, to), [louages.data, from, to]);
  const stationChoices = (stations.data ?? []).map((station) => ({ value: station.nom, label: station.nom }));
  const choices = [{ value: "", label: t.louages.allStations }, ...stationChoices];

  function changeRoute(setter: (value: string) => void, value: string): void {
    setter(value);
    setFocus(null);
  }
  function selectLouage(id: number): void {
    setFocus((previous) => ({ id, version: (previous?.version ?? 0) + 1 }));
  }

  let body: JSX.Element;
  if (louages.isPending || stations.isPending) {
    body = <LoadingBlock />;
  } else if (louages.isError) {
    body = <ErrorBlock message={errorMessage(louages.error, t)} onRetry={() => void louages.refetch()} />;
  } else if (stations.isError) {
    body = <ErrorBlock message={errorMessage(stations.error, t)} onRetry={() => void stations.refetch()} />;
  } else {
    const noActiveLouages = louages.data.length === 0;
    body = (
      <>
        <div className="grid gap-3 min-[400px]:grid-cols-2">
          <ChoiceField label={t.passenger.from} value={from} choices={choices} onChange={(event) => { changeRoute(setFrom, event.target.value); }} />
          <ChoiceField label={t.passenger.to} value={to} choices={choices} onChange={(event) => { changeRoute(setTo, event.target.value); }} />
        </div>
        <section aria-label={t.louages.mapLabel}>
          <ClientOnly fallback={<div className="h-[60vh] min-h-[360px] md:h-[70vh]"><LoadingBlock /></div>}>
            <Suspense fallback={<div className="h-[60vh] min-h-[360px] md:h-[70vh]"><LoadingBlock /></div>}>
              <LouageMap louages={filtered} focus={focus} filterKey={`${from}:${to}`} onSelect={selectLouage} />
            </Suspense>
          </ClientOnly>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-sm font-bold text-ink" aria-label={t.louages.legendTitle}>
            <span className="font-black">{t.louages.legendTitle}</span>
            <span className="flex items-center gap-1.5"><span className="size-4 rounded-full border-2 border-card bg-valid shadow-[0_0_0_1px_var(--ink)]" aria-hidden="true" />{t.louages.legendMany}</span>
            <span className="flex items-center gap-1.5"><span className="size-4 rounded-full border-2 border-card bg-sun shadow-[0_0_0_1px_var(--ink)]" aria-hidden="true" />{t.louages.legendFew}</span>
            <span className="flex items-center gap-1.5"><span className="size-4 rounded-full border-2 border-card bg-asphalt shadow-[0_0_0_1px_var(--ink)]" aria-hidden="true" />{t.louages.legendFull}</span>
          </div>
          <p className="mt-3 text-center text-sm font-bold text-muted-foreground">{t.louages.updateNote}</p>
        </section>
        {noActiveLouages ? (
          <EmptyBlock icon={<CarFront className="size-8" aria-hidden="true" />} title={t.louages.noService} text={t.louages.noServiceHint} />
        ) : filtered.length === 0 ? (
          <EmptyBlock icon={<MapPin className="size-8" aria-hidden="true" />} title={t.louages.empty} text={t.louages.emptyHint} />
        ) : (
          <section aria-labelledby="louage-list-title">
            <h2 id="louage-list-title" className="mb-3 text-2xl font-black text-ink">{t.louages.available(filtered.length)}</h2>
            <ul className="space-y-4">
              {filtered.map((louage) => (
                <LouageItem key={louage.vehicule_id} louage={louage} now={now}
                  selected={focus?.id === louage.vehicule_id} onSelect={() => { selectLouage(louage.vehicule_id); }} />
              ))}
            </ul>
          </section>
        )}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="flex items-center gap-3">
          <CarFront className="size-9 text-road" aria-hidden="true" />
          <h1 className="text-4xl font-black text-ink">{t.louages.title}</h1>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{t.louages.intro}</p>
      </div>
      {body}
    </div>
  );
}
