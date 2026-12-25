import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ErrorBlock, LoadingBlock, TripRoute } from "./bits";
import { SeatPicker } from "./seat-picker";
import { BookingHeader } from "./booking-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api";
import { formatDay, formatTime } from "@/lib/yalla/format";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

/**
 * The contract has no GET /horaires/:id, so the trip is found in GET /horaires?depart&arrivee.
 */
export function BookingFlow({ tripId, from, to, conflict = false }: { tripId: number | null; from: number; to: number; conflict?: boolean }) {
  const t = useT();
  const navigate = useNavigate();
  const trips = useQuery({ queryKey: ["horaires", from, to], queryFn: () => api.horaires(from, to), enabled: !!tripId && !!from && !!to });
  const seats = useQuery({ queryKey: ["places", tripId], queryFn: () => api.places(tripId ?? 0), enabled: !!tripId, refetchInterval: 15_000 });
  const [seat, setSeat] = useState<number | null>(null);
  const [message, setMessage] = useState<"seatTakenNow" | "pickSeatFirst" | "">(conflict ? "seatTakenNow" : "");

  const back = (
    <Link to="/where" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "self-start")}>
      <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
      {t.passenger.back}
    </Link>
  );

  const trip = trips.data?.find((x) => x.id === tripId);
  if (!tripId || !from || !to || (trips.data && !trip)) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        {back}
        <ErrorBlock message={t.passenger.tripNotFound} onRetry={() => void trips.refetch()} />
      </div>
    );
  }
  const failed = trips.error ?? seats.error;
  if (failed && (!trips.data || !seats.data)) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4">
        {back}
        <ErrorBlock message={errorMessage(failed, t)} onRetry={() => { void trips.refetch(); void seats.refetch(); }} />
      </div>
    );
  }
  if (!trip || !seats.data) return <LoadingBlock />;

  const taken = seats.data.places_prises;
  const capacity = trip.places_libres + taken.length;
  const data = trip;

  function confirm() {
    if (!seat) return setMessage("pickSeatFirst");
    void navigate({ to: "/pay", search: { id: data.id, from, to, seat } });
  }

  return (
    <div className="flex flex-col gap-6 rounded-[2rem] bg-card p-4 sm:p-6">
      <BookingHeader trip={data} step={0} />
      <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      {back}
      <header className="flex flex-col gap-1">
        <TripRoute from={data.depart} to={data.arrivee} className="text-xl font-bold text-ink" />
        <p className="font-semibold text-muted-foreground">
          {formatDay(data.date_depart)} · {formatTime(data.date_depart)} <ArrowRight className="inline size-4 rtl:rotate-180" aria-hidden="true" /> {formatTime(data.date_arrivee)} · {t.transport[data.type]}
        </p>
      </header>
      <section aria-labelledby="seat-title" className="flex flex-col gap-3 border-y-2 border-road/15 py-4 sm:py-6">
        <h2 id="seat-title" className="text-2xl font-extrabold text-ink">{t.passenger.chooseSeat}</h2>
        <SeatPicker capacity={capacity} taken={taken} selected={seat} onSelect={setSeat} />
      </section>
      {message && (
        <p role="alert" className="rounded-2xl bg-yalla-tint px-4 py-3 font-semibold text-ink">{t.passenger[message]}</p>
      )}
      <Button size="lg" onClick={confirm}>
        {t.payment.continue}<ArrowRight className="rtl:rotate-180" aria-hidden="true" />
      </Button>
      </div>
    </div>
  );
}
