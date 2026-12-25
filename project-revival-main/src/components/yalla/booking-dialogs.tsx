import { useState } from "react";
import type { JSX } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { ApiError, api, errorMessage, visibleTrips } from "@/lib/api";
import type { Horaire, ReservationItem } from "@/lib/api";
import { canMoveTo } from "@/lib/yalla/tickets";
import type { PaymentState, ReservationChange } from "@/lib/yalla/tickets";
import { formatDay, formatTime } from "@/lib/yalla/format";
import { ErrorBlock, LoadingBlock, SeatsLight, TransportIcon, TripRoute } from "./bits";
import { SeatPicker } from "./seat-picker";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/yalla/i18n";

// Mounted only while open. "seat" keeps the trip; "trip" picks another trip of the same route, then a seat.
export function ChangeBookingDialog({ reservation, mode, payment, onClose }: {
  reservation: ReservationItem; mode: "seat" | "trip"; payment: PaymentState; onClose: () => void;
}): JSX.Element {
  const t = useT();
  const k = t.tickets;
  const queryClient = useQueryClient();
  const [picked, setPicked] = useState<Horaire | null>(null);
  const [seat, setSeat] = useState<number | null>(null);
  const [formError, setFormError] = useState("");

  // The contract has no GET /horaires/:id: trips of the route come from GET /horaires?depart&arrivee.
  const stations = useQuery({ queryKey: ["stations"], queryFn: () => api.stations(), staleTime: 3_600_000 });
  const from = stations.data?.find((s) => s.nom === reservation.depart)?.id ?? 0;
  const to = stations.data?.find((s) => s.nom === reservation.arrivee)?.id ?? 0;
  const trips = useQuery({ queryKey: ["horaires", from, to], queryFn: () => api.horaires(from, to), enabled: from > 0 && to > 0 });
  const current = trips.data?.find((trip) => trip.id === reservation.horaire_id);
  const target = mode === "seat" ? reservation.horaire_id : picked?.id;
  const places = useQuery({ queryKey: ["places", target], queryFn: () => api.places(target ?? 0), enabled: target !== undefined });

  const change = useMutation({
    mutationFn: (input: ReservationChange) => api.updateReservation(reservation.id, input),
    onSuccess: () => { toast.success(k.changed); void queryClient.invalidateQueries(); onClose(); },
    onError: (error) => {
      setFormError(errorMessage(error, t, "bookingChange"));
      if (error instanceof ApiError && error.status === 409) { setSeat(null); void places.refetch(); void trips.refetch(); }
    },
  });
  function confirm(): void {
    if (seat === null) {return;}
    setFormError("");
    change.mutate(mode === "seat" ? { numero_place: seat } : { horaire_id: picked?.id ?? reservation.horaire_id, numero_place: seat });
  }

  const others = visibleTrips(trips.data ?? []).filter((trip) => trip.id !== reservation.horaire_id && trip.places_libres > 0);
  const seatTrip = mode === "seat" ? current : picked;
  const taken = places.data?.places_prises ?? [];
  const capacity = seatTrip === undefined || seatTrip === null ? Math.max(reservation.numero_place, ...taken) : seatTrip.places_libres + taken.length;
  const failed = stations.error ?? trips.error ?? places.error;
  const loading = stations.isPending || (from > 0 && to > 0 && trips.isPending) || (target !== undefined && places.isPending);
  const choosingTrip = mode === "trip" && picked === null;

  let body: JSX.Element;
  if (failed !== null) {
    body = <ErrorBlock message={errorMessage(failed, t)} onRetry={() => { void stations.refetch(); void trips.refetch(); void places.refetch(); }} />;
  } else if (loading) {
    body = <LoadingBlock />;
  } else if (choosingTrip) {
    body = others.length === 0 ? <p className="py-6 text-center font-bold text-ink">{k.noOtherTrips}</p> : (
      <ul className="flex flex-col gap-2" aria-label={k.pickTrip}>
        {others.map((trip) => {
          const allowed = canMoveTo(payment, reservation.tarif, trip.tarif);
          return (
            <li key={trip.id}>
              <button
                type="button" disabled={!allowed} onClick={() => { setPicked(trip); setSeat(null); setFormError(""); }}
                className="flex w-full flex-col gap-1 rounded-2xl border-2 border-asphalt bg-card p-3 text-start hover:border-road focus-visible:border-road focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="flex items-center gap-2 font-black text-ink"><TransportIcon type={trip.type} className="size-4 shrink-0 text-road" />{formatDay(trip.date_depart)} · {formatTime(trip.date_depart)} · {t.transport[trip.type]}</span>
                  <span className="font-black text-road">{t.passenger.price(trip.tarif)}</span>
                </span>
                {allowed ? <SeatsLight seatsLeft={trip.places_libres} /> : <span className="text-sm font-bold text-destructive">{k.differentPrice}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    );
  } else {
    body = (
      <div className="flex flex-col gap-4">
        {picked !== null && (
          <>
            <Button variant="ghost" size="sm" className="self-start" onClick={() => { setPicked(null); setSeat(null); }}><ArrowLeft className="rtl:rotate-180" aria-hidden="true" />{k.otherTrips}</Button>
            <p className="font-black text-ink">{formatDay(picked.date_depart)} · {formatTime(picked.date_depart)}</p>
          </>
        )}
        <h3 className="text-lg font-extrabold text-ink">{k.pickSeat}</h3>
        <SeatPicker capacity={capacity} taken={taken} selected={seat} onSelect={setSeat} />
        {formError !== "" && <p role="alert" className="text-sm font-bold text-destructive">{formError}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose}>{t.admin.cancel}</Button>
          <Button disabled={seat === null || change.isPending} onClick={confirm}>{change.isPending ? k.changing : k.confirmChange}</Button>
        </div>
      </div>
    );
  }

  return (
    <Dialog open onOpenChange={(next) => { if (!next) {onClose();} }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black text-ink">{mode === "seat" ? k.changeSeatTitle : k.changeTripTitle}</DialogTitle>
          <DialogDescription asChild><div><TripRoute from={reservation.depart} to={reservation.arrivee} className="font-bold text-ink" /></div></DialogDescription>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}

// Asks before cancelling; stays open to show why the server refused.
export function CancelBookingDialog({ reservation, paid, onClose }: { reservation: ReservationItem; paid: boolean; onClose: () => void }): JSX.Element {
  const t = useT();
  const k = t.tickets;
  const queryClient = useQueryClient();
  const [error, setError] = useState("");
  const cancel = useMutation({
    mutationFn: () => api.cancel(reservation.id),
    onSuccess: () => { toast.success(t.passenger.cancelDone); void queryClient.invalidateQueries(); onClose(); },
    onError: (failure) => {
      setError(errorMessage(failure, t, "bookingCancel"));
      if (failure instanceof ApiError && failure.status === 409) {void queryClient.invalidateQueries({ queryKey: ["reservations"] });}
    },
  });
  return (
    <AlertDialog open onOpenChange={(next) => { if (!next) {onClose();} }}>
      <AlertDialogContent className="rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-2xl font-black text-ink">{k.cancelTitle}</AlertDialogTitle>
          <AlertDialogDescription>{k.cancelText}{paid ? ` ${k.cancelRefund}` : ""}</AlertDialogDescription>
        </AlertDialogHeader>
        {error !== "" && <p role="alert" className="text-sm font-bold text-destructive">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel>{t.passenger.cancelKeep}</AlertDialogCancel>
          <Button variant="destructive" disabled={cancel.isPending} onClick={() => { setError(""); cancel.mutate(); }}>{cancel.isPending ? t.passenger.cancelling : k.cancelConfirm}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
