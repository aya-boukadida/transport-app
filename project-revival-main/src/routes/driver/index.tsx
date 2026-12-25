import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarX, ScanLine, Users } from "lucide-react";
import { errorMessage } from '@/lib/api';
import type { DriverHoraire } from '@/lib/api';
import { driverTripsQuery, useDriverLive } from "@/components/yalla/driver-live";
import { SharePositionCard } from "@/components/yalla/share-position";
import { EmptyBlock, ErrorBlock, LoadingBlock, TransportIcon, TripRoute } from "@/components/yalla/bits";
import { formatDay, formatTime, tunisDayKey } from "@/lib/yalla/format";
import { useT } from "@/lib/yalla/i18n";

export const Route = createFileRoute("/driver/")({ component: DriverTrips });

function DriverTrips() {
  const t = useT();
  const trips = useQuery(driverTripsQuery);
  const [now] = useState(() => Date.now());
  if (trips.isPending) {return <LoadingBlock />;}
  if (trips.isError) {return <ErrorBlock message={errorMessage(trips.error, t)} onRetry={() => void trips.refetch()} />;}
  const today = tunisDayKey(now);
  const sorted = [...trips.data].toSorted((a, b) => a.date_depart.localeCompare(b.date_depart));
  const todays = sorted.filter((x) => tunisDayKey(x.date_depart) === today);
  const later = sorted.filter((x) => tunisDayKey(x.date_depart) !== today);
  const everyTrip = sorted.some((x) => x.reservations_confirmees === null);
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-black text-ink">{t.driver.todayTitle}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t.driver.liveNote}</p>
      </div>
      {everyTrip && <p className="rounded-2xl bg-yalla-tint p-3 text-sm font-bold text-ink">{t.driver.allTrips}</p>}
      <SharePositionCard trips={sorted} />
      {sorted.length === 0 ? (
        <EmptyBlock icon={<CalendarX className="size-8" />} title={t.driver.noTrips} text={t.driver.noTripsHint} />
      ) : (
        <>
          {todays.length > 0 ? <TripList trips={todays} /> : <p className="font-bold text-muted-foreground">{t.driver.noMoreToday}</p>}
          {later.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xl font-black text-ink">{t.driver.comingUp}</h2>
              <TripList trips={later} showDay />
            </section>
          )}
        </>
      )}
    </div>
  );
}

function TripList({ trips, showDay }: { trips: Array<DriverHoraire>; showDay?: boolean }) {
  const t = useT();
  const { newIds } = useDriverLive();
  return (
    <ul className="space-y-3">
      {trips.map((trip) => {
        const fresh = newIds[trip.id]?.length ?? 0;
        return (
          <li key={trip.id} className="rounded-3xl border-2 border-ink bg-card p-4 shadow-[4px_4px_0_var(--ink)]">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
              <div className="min-w-0">
                <p className="text-3xl font-black text-ink">
                  {formatTime(trip.date_depart)}
                  {showDay === true && <span className="ms-2 text-base font-bold text-muted-foreground">{formatDay(trip.date_depart)}</span>}
                </p>
                <TripRoute from={trip.depart} to={trip.arrivee} className="text-lg font-bold text-ink" />
                <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                  <TransportIcon type={trip.type} className="size-4" /> {trip.ligne}{trip.reservations_confirmees !== null && " · "}{trip.reservations_confirmees !== null && <><Users className="size-4" aria-hidden="true" /> {t.driver.bookings(trip.reservations_confirmees)}</>}
                </p>
              </div>
              {fresh > 0 && <span className="shrink-0 rounded-full bg-destructive px-3 py-1 text-sm font-bold text-white" aria-label={t.driver.newBadgeLong(fresh)}>{t.driver.newBadge(fresh)}</span>}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/driver/trips/$tripId" params={{ tripId: String(trip.id) }} className="inline-flex h-11 items-center gap-2 rounded-full bg-road px-5 font-bold text-primary-foreground">
                <Users className="size-4" aria-hidden="true" /> {t.driver.passengersTitle}
              </Link>
              <Link to="/driver/scan" search={{ trip: trip.id }} className="inline-flex h-11 items-center gap-2 rounded-full border-2 border-road px-5 font-bold text-road">
                <ScanLine className="size-4" aria-hidden="true" /> {t.driver.scanTab}
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
