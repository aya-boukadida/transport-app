import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, CheckCircle2, CreditCard, Loader2, Smartphone, ShieldCheck } from "lucide-react";
import { BookingHeader } from "./booking-header";
import { ErrorBlock, LoadingBlock, TransportIcon, TripRoute } from "./bits";
import { TextField } from "./fields";
import { TicketCard } from "./ticket-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError, USE_MOCK, api, bookAndPay, errorMessage, typeFromLigne, type ReservationItem } from "@/lib/api";
import { emptyPaymentFields, PAYMENT_DELAY, spaceCardNumber, validatePayment, type PaymentErrors, type PaymentMethod } from "@/lib/yalla/payment";
import { formatDay, formatTime } from "@/lib/yalla/format";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

const METHODS: PaymentMethod[] = ["clictopay", "edinar", "flouci", "international"];

// Books and pays a new seat, or, with `reservationId`, pays a booking that already exists (POST /paiements only).
export function PaymentFlow({ tripId, from, to, seat, reservationId }: { tripId: number; from: number; to: number; seat: number; reservationId?: number }) {
  const t = useT();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const existing = reservationId !== undefined;
  const trips = useQuery({ queryKey: ["horaires", from, to], queryFn: () => api.horaires(from, to), enabled: !existing && !!from && !!to });
  const mine = useQuery({ queryKey: ["reservations"], queryFn: () => api.reservations(), enabled: existing });
  const reservation = mine.data?.find((item) => item.id === reservationId && item.statut === "confirmee");
  const trip = existing
    ? (reservation ? { id: reservation.horaire_id, depart: reservation.depart, arrivee: reservation.arrivee, date_depart: reservation.date_depart, date_arrivee: reservation.date_arrivee, ligne: reservation.ligne, tarif: reservation.tarif, type: typeFromLigne(reservation.ligne) ?? "bus" as const } : undefined)
    : trips.data?.find((item) => item.id === tripId);
  const seatNumber = reservation?.numero_place ?? seat;
  const [method, setMethod] = useState<PaymentMethod>("clictopay");
  // Sensitive values live ONLY in this component. Only numeric trip/seat IDs reach bookAndPay.
  const [fields, setFields] = useState(emptyPaymentFields);
  const [errors, setErrors] = useState<PaymentErrors>({});
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [message, setMessage] = useState<unknown>(null);
  const [booked, setBooked] = useState<ReservationItem | null>(null);
  const fieldError = (key: keyof typeof fields) => errors[key] ? { error: t.payment.errors[key] } : {};

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current || !trip) return;
    const nextErrors = validatePayment(method, fields);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    try {
      await new Promise((resolve) => setTimeout(resolve, PAYMENT_DELAY));
      setFields(emptyPaymentFields());
      if (reservation) {
        await api.pay(reservation.id);
        setBooked(reservation);
      } else {
        const created = await bookAndPay(trip.id, seat);
        setBooked({ ...created, date_depart: trip.date_depart, date_arrivee: trip.date_arrivee, ligne: trip.ligne, tarif: trip.tarif, depart: trip.depart, arrivee: trip.arrivee });
      }
      void queryClient.invalidateQueries();
    } catch (error) {
      if (existing) {
        setMessage(error);
        void queryClient.invalidateQueries();
      } else if (error instanceof ApiError && error.status === 409) {
        void queryClient.invalidateQueries({ queryKey: ["places", tripId] });
        void navigate({ to: "/book", search: { id: tripId, from, to, conflict: true }, replace: true });
      } else setMessage(error);
    } finally {
      setFields(emptyPaymentFields());
      setBusy(false);
      inFlight.current = false;
    }
  }

  if (existing) {
    if (mine.data && !trip) return <ErrorBlock message={t.passenger.tripNotFound} onRetry={() => void mine.refetch()} />;
    if (mine.error && !trip) return <ErrorBlock message={errorMessage(mine.error, t)} onRetry={() => void mine.refetch()} />;
  } else {
    if (!tripId || !from || !to || !seat || (trips.data && !trip)) return <ErrorBlock message={t.passenger.tripNotFound} onRetry={() => void trips.refetch()} />;
    if (trips.error && !trip) return <ErrorBlock message={errorMessage(trips.error, t)} onRetry={() => void trips.refetch()} />;
  }
  if (!trip) return <LoadingBlock />;

  return <div className="flex flex-col gap-6 rounded-[2rem] bg-card p-4 sm:p-6">
    <BookingHeader trip={trip} step={booked ? 2 : 1} />
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      {booked ? <>
        <p className="flex items-center gap-2 font-bold text-road"><CheckCircle2 className="size-6 shrink-0 text-valid" />{t.passenger.bookedText}</p>
        <TicketCard reservation={booked} payment="paid" />
        <Link to="/tickets" className={buttonVariants({ size: "lg" })}>{t.app.myTickets}</Link>
      </> : <>
        {existing
          ? <Link to="/tickets" className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "self-start")}><ArrowLeft className="rtl:rotate-180" />{t.tickets.payBack}</Link>
          : <Link to="/book" search={{ id: tripId, from, to }} className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "self-start")}><ArrowLeft className="rtl:rotate-180" />{t.payment.back}</Link>}
        <article aria-label={t.payment.summary} className="flex flex-col gap-3 border-y-2 border-road/20 py-5">
          <TripRoute from={trip.depart} to={trip.arrivee} className="text-xl font-extrabold text-road" />
          <p className="text-sm font-semibold text-ink">{formatDay(trip.date_depart)} · {formatTime(trip.date_depart)} <ArrowRight className="inline size-4 rtl:rotate-180" aria-hidden="true" /> {formatTime(trip.date_arrivee)}</p>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <span className="flex min-w-0 items-center gap-2 text-sm font-bold text-ink"><TransportIcon type={trip.type} className="size-4 shrink-0" />{t.transport[trip.type]} · {t.passenger.seat(seatNumber)}</span>
            <strong className="shrink-0 text-lg text-road">{t.passenger.price(trip.tarif)}</strong>
          </div>
        </article>
        <form noValidate onSubmit={(event) => void submit(event)} className="flex flex-col gap-5">
          <fieldset disabled={busy} className="flex min-w-0 flex-col gap-4">
            <legend className="mb-3 text-xl font-extrabold text-road">{t.passenger.payWith}</legend>
            <div role="radiogroup" aria-label={t.passenger.payWith} className="grid grid-cols-2 gap-3">
              {METHODS.map((value) => <Button key={value} type="button" role="radio" aria-checked={method === value} variant={method === value ? "default" : "outline"} onClick={() => { setMethod(value); setFields(emptyPaymentFields()); setErrors({}); }} className="h-24 min-w-0 flex-col whitespace-normal rounded-xl px-3 text-center text-sm">
                {value === "flouci" ? <Smartphone /> : <CreditCard />}{t.passenger.methods[value]}
              </Button>)}
            </div>
            {method === "flouci" ? <TextField label={t.payment.phone} type="tel" inputMode="numeric" autoComplete="off" maxLength={8} value={fields.phone} onChange={(event) => setFields({ ...fields, phone: event.target.value.replace(/\D/g, "").slice(0, 8) })} {...fieldError("phone")} /> : <>
              <TextField label={t.payment.name} autoComplete="off" value={fields.name} onChange={(event) => setFields({ ...fields, name: event.target.value })} {...fieldError("name")} />
              <TextField label={t.payment.number} dir="ltr" inputMode="numeric" autoComplete="off" value={fields.number} onChange={(event) => setFields({ ...fields, number: spaceCardNumber(event.target.value) })} {...fieldError("number")} />
              <div className="grid grid-cols-2 items-start gap-3">
                <TextField label={t.payment.expiry} dir="ltr" inputMode="numeric" placeholder={t.payment.expiryPlaceholder} autoComplete="off" maxLength={5} value={fields.expiry} onChange={(event) => { const digits = event.target.value.replace(/\D/g, "").slice(0, 4); setFields({ ...fields, expiry: digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits }); }} {...fieldError("expiry")} />
                <TextField label={t.payment.cvv} type="password" inputMode="numeric" autoComplete="off" maxLength={3} value={fields.cvv} onChange={(event) => setFields({ ...fields, cvv: event.target.value.replace(/\D/g, "").slice(0, 3) })} {...fieldError("cvv")} />
              </div>
            </>}
          </fieldset>
          <p className="flex items-start gap-2 rounded-xl bg-yalla-tint p-4 text-sm font-semibold text-ink"><ShieldCheck className="size-5 shrink-0 text-road" />{t.payment.notice}</p>
          {USE_MOCK && method !== "flouci" && <p className="text-sm text-muted-foreground">{t.payment.hint}</p>}
          {message != null && <p role="alert" className="font-bold text-destructive">{errorMessage(message, t, existing ? "alreadyPaid" : undefined)}</p>}
          <Button type="submit" size="lg" disabled={busy}>{busy ? <><Loader2 className="animate-spin motion-reduce:animate-none" />{t.passenger.paying}</> : t.passenger.pay(trip.tarif)}</Button>
        </form>
      </>}
    </div>
  </div>;
}