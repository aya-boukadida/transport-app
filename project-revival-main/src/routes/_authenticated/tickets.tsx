import { pageHead } from "@/lib/yalla/locale";
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeftRight, Armchair, CreditCard, Ticket, X } from "lucide-react";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/yalla/bits";
import { TicketCard } from "@/components/yalla/ticket-card";
import { CancelBookingDialog, ChangeBookingDialog } from "@/components/yalla/booking-dialogs";
import { Button, buttonVariants } from "@/components/ui/button";
import { api, errorMessage, type ReservationItem as Reservation } from "@/lib/api";
import { paymentState } from "@/lib/yalla/tickets";
import type { PaymentState } from "@/lib/yalla/tickets";
import { useT } from "@/lib/yalla/i18n";

export const Route = createFileRoute("/_authenticated/tickets")({
  head: () => pageHead("tickets"),
  component: TicketsPage,
});

function TicketsPage() {
  const t = useT();
  const k = t.tickets;
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ["reservations"], queryFn: () => api.reservations() });
  // The badge needs GET /paiements; without it the tickets still show, just without a badge or "Pay now".
  const payments = useQuery({ queryKey: ["paiements"], queryFn: () => api.paiements() });
  const [changing, setChanging] = useState<{ reservation: Reservation; mode: "seat" | "trip" } | null>(null);
  const [cancelling, setCancelling] = useState<Reservation | null>(null);

  const [now] = useState(() => Date.now());
  const isUpcoming = (r: Reservation) => r.statut === "confirmee" && new Date(r.date_depart).getTime() > now;
  const sorted = [...(data ?? [])].toSorted((a, b) => a.date_depart.localeCompare(b.date_depart));
  const upcoming = sorted.filter(isUpcoming);
  const history = sorted.filter((r) => !isUpcoming(r)).toReversed();
  const stateOf = (r: Reservation): PaymentState | undefined => (payments.data === undefined ? undefined : paymentState(r.id, payments.data));

  function actionsFor(r: Reservation) {
    return (
      <div className="flex flex-wrap gap-2">
        {stateOf(r) === "unpaid" && (
          <Link to="/pay" search={{ reservation: r.id }} className={buttonVariants({ size: "sm" })}><CreditCard aria-hidden="true" />{k.payNow}</Link>
        )}
        <Button variant="outline" size="sm" onClick={() => { setChanging({ reservation: r, mode: "seat" }); }}><Armchair aria-hidden="true" />{k.changeSeat}</Button>
        <Button variant="outline" size="sm" onClick={() => { setChanging({ reservation: r, mode: "trip" }); }}><ArrowLeftRight aria-hidden="true" />{k.changeTrip}</Button>
        <Button variant="outline" size="sm" onClick={() => { setCancelling(r); }}><X aria-hidden="true" />{t.passenger.cancel}</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="text-4xl font-extrabold text-road">{t.passenger.myTicketsTitle}</h1>
      {isLoading && !data ? (
        <LoadingBlock />
      ) : error && !data ? (
        <ErrorBlock message={errorMessage(error, t)} onRetry={() => void refetch()} />
      ) : (data ?? []).length === 0 ? (
        <div className="flex flex-col gap-4">
          <EmptyBlock icon={<Ticket className="size-7" aria-hidden="true" />} title={t.passenger.noTickets} text={t.passenger.noTicketsHint} />
          <Link to="/where" className={buttonVariants({ size: "lg" })}>
            {t.passenger.findTrip}
          </Link>
        </div>
      ) : (
        <>
          {payments.isError && <ErrorBlock message={errorMessage(payments.error, t)} onRetry={() => void payments.refetch()} />}
          {upcoming.length > 0 && (
            <section className="flex flex-col gap-4" aria-labelledby="upcoming">
              <h2 id="upcoming" className="text-2xl font-extrabold text-ink">
                {t.passenger.upcoming}
              </h2>
              {upcoming.map((r) => (
                <TicketCard key={r.id} reservation={r} payment={stateOf(r)} actions={actionsFor(r)} />
              ))}
            </section>
          )}
          {history.length > 0 && (
            <section className="flex flex-col gap-4" aria-labelledby="history">
              <h2 id="history" className="text-2xl font-extrabold text-ink">
                {t.passenger.history}
              </h2>
              {history.map((r) => (
                <TicketCard key={r.id} reservation={r} payment={stateOf(r)} departed={r.statut === "confirmee"} />
              ))}
            </section>
          )}
        </>
      )}
      {changing !== null && (
        <ChangeBookingDialog
          key={`${changing.reservation.id}-${changing.mode}`} reservation={changing.reservation} mode={changing.mode}
          payment={stateOf(changing.reservation) ?? "unpaid"} onClose={() => { setChanging(null); }}
        />
      )}
      {cancelling !== null && <CancelBookingDialog key={cancelling.id} reservation={cancelling} paid={stateOf(cancelling) === "paid"} onClose={() => { setCancelling(null); }} />}
    </div>
  );
}
