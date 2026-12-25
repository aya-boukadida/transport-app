import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Circle, Phone, ScanLine, UserX } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { driverTripsQuery, POLL_MS, useDriverLive } from "@/components/yalla/driver-live";
import { EmptyBlock, ErrorBlock, LoadingBlock, TripRoute } from "@/components/yalla/bits";
import { formatDay, formatTime } from "@/lib/yalla/format";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/driver/trips/$tripId")({ component: TripPassengers });

function TripPassengers() {
  const t = useT();
  const tripId = Number(Route.useParams().tripId);
  const { newIds, markSeen } = useDriverLive();
  const trips = useQuery(driverTripsQuery);
  const passengers = useQuery({ queryKey: ["driver", "passengers", tripId], queryFn: () => api.passagers(tripId), refetchInterval: POLL_MS });
  const fresh = new Set(newIds[tripId] ?? []);
  useEffect(() => () =>{  markSeen(tripId); }, [tripId, markSeen]);

  const trip = trips.data?.find((x) => x.id === tripId);
  const back = (
    <Link to="/driver" className="inline-flex items-center gap-1 text-sm font-bold text-road">
      <ArrowLeft className="size-4" aria-hidden="true" /> {t.driver.backToTrips}
    </Link>
  );
  if (trips.isPending || passengers.isPending) {return <LoadingBlock />;}
  if (passengers.isError) {return <div className="space-y-4">{back}<ErrorBlock message={errorMessage(passengers.error, t)} onRetry={() => void passengers.refetch()} /></div>;}
  if (!trip) {return <div className="space-y-4">{back}<p className="font-bold">{t.driver.tripNotFound}</p></div>;}
  const list = passengers.data;
  const boarded = list.filter((p) => p.embarque).length;
  return (
    <div className="space-y-6">
      {back}
      <div>
        <p className="text-sm font-bold text-muted-foreground">{formatDay(trip.date_depart)} · {formatTime(trip.date_depart)}</p>
        <TripRoute from={trip.depart} to={trip.arrivee} className="text-3xl font-black text-ink" />
        <p className="mt-1 font-bold text-ink">{t.driver.boardedCount(boarded, list.length)}</p>
      </div>
      <Link to="/driver/scan" search={{ trip: tripId }} className="inline-flex h-12 items-center gap-2 rounded-full bg-road px-6 font-bold text-primary-foreground">
        <ScanLine className="size-5" aria-hidden="true" /> {t.driver.scanTab}
      </Link>
      <h2 className="text-xl font-black text-ink">{t.driver.passengersTitle}</h2>
      {list.length === 0 ? (
        <EmptyBlock icon={<UserX className="size-8" />} title={t.driver.noPassengers} text={t.driver.noPassengersHint} />
      ) : (
        <ul className="space-y-2">
          {list.map((p) => {
            const name = `${p.prenom} ${p.nom}`;
            return (
              <li key={p.reservation_id} className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border-2 bg-card p-3", fresh.has(p.reservation_id) ? "border-yalla bg-yalla-tint" : "border-asphalt")}>
                <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl bg-road text-primary-foreground" aria-label={t.driver.seatNumber(p.numero_place)}>
                  <span className="text-[10px] font-bold uppercase">{t.driver.seat}</span>
                  <span className="text-lg font-black leading-none">{p.numero_place}</span>
                </span>
                <div className="min-w-0">
                  <p className="truncate font-bold text-ink">
                    {name}
                    {fresh.has(p.reservation_id) && <span className="ms-2 rounded-full bg-destructive px-2 text-xs text-white">{t.driver.newTag}</span>}
                  </p>
                  <p className={cn("mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold", p.embarque ? "bg-valid text-white" : "bg-muted text-muted-foreground")}>
                    {p.embarque ? <CheckCircle2 className="size-3.5" aria-hidden="true" /> : <Circle className="size-3.5" aria-hidden="true" />}
                    {p.embarque ? t.driver.boarded : t.driver.notBoarded}
                  </p>
                </div>
                {p.telephone && (
                  <a href={`tel:${p.telephone}`} aria-label={t.driver.call(name)} className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-road text-road">
                    <Phone className="size-5" aria-hidden="true" />
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
