import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { TransportIcon, TripRoute } from "./bits";
import { Button } from "@/components/ui/button";
import { api, typeFromLigne, type ReservationItem } from "@/lib/api";
import { formatDay, formatTime } from "@/lib/yalla/format";
import type { PaymentState } from "@/lib/yalla/tickets";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

function Qr({ reservationId, label }: { reservationId: number; label: string }) {
  const t = useT();
  const billet = useQuery({ queryKey: ["billet", reservationId], queryFn: () => api.billet(reservationId) });
  const [copied, setCopied] = useState(false);
  if (!billet.data) {
    return <div className="size-36 animate-pulse rounded-xl bg-asphalt/40 motion-reduce:animate-none" aria-hidden="true" />;
  }
  const { image, code_qr, utilise } = billet.data;
  async function copy() {
    try {
      await navigator.clipboard.writeText(code_qr);
      setCopied(true);
      toast.success(t.common.codeCopied);
    } catch {
      toast.error(t.common.copyFailed);
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-4">
      <img src={image} alt={label} width={144} height={144} className={cn("size-36 rounded-xl border-2 border-asphalt", utilise && "opacity-40")} />
      <div className="flex min-w-0 flex-col gap-2">
        {utilise && <span className="self-start rounded-full bg-asphalt px-3 py-1 text-sm font-bold text-ink">{t.tickets.used}</span>}
        <span className="text-xs font-bold text-muted-foreground">{t.passenger.ticketCode}</span>
        <span dir="ltr" className="break-all font-mono text-sm text-ink">{code_qr}</span>
        <Button variant="outline" size="sm" className="self-start" onClick={() => void copy()}>
          <Copy aria-hidden="true" />
          {copied ? t.common.copied : t.common.copyCode}
        </Button>
      </div>
    </div>
  );
}

const PAYMENT_TONE: Record<PaymentState, string> = { paid: "bg-valid text-card", unpaid: "bg-sun text-ink", refunded: "bg-asphalt text-ink" };

export function TicketCard({ reservation, departed, actions, payment }: { reservation: ReservationItem; departed?: boolean; actions?: ReactNode; payment?: PaymentState | undefined }) {
  const t = useT();
  const cancelled = reservation.statut === "annulee";
  const type = typeFromLigne(reservation.ligne);
  return (
    <article id={`ticket-${reservation.id}`} className={cn("scroll-mt-24", "flex flex-col gap-4 rounded-[1.75rem] border-2 bg-card p-4", cancelled || departed ? "border-asphalt" : "border-road")}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col">
          <span className="text-sm font-bold text-muted-foreground">{formatDay(reservation.date_depart)}</span>
          <span className="text-3xl font-extrabold tabular-nums text-ink">{formatTime(reservation.date_depart)}</span>
        </div>
        {type && (
          <span className="flex h-10 items-center gap-2 rounded-full bg-yalla px-3 text-sm font-bold text-ink">
            <TransportIcon type={type} className="size-5" />
            {t.transport[type]}
          </span>
        )}
      </div>
      <TripRoute from={reservation.depart} to={reservation.arrivee} className="text-xl font-bold text-road" />
      <div className="flex flex-col gap-3 border-t-2 border-dashed border-asphalt/70 pt-4">
        <p className="text-2xl font-extrabold text-ink">
          {t.passenger.seat(reservation.numero_place)} · <span className="text-lg">{t.passenger.price(reservation.tarif)}</span>
        </p>
        {payment !== undefined && <span className={cn("self-start rounded-full px-3 py-1 text-sm font-bold", PAYMENT_TONE[payment])}>{t.tickets[payment]}</span>}
        {cancelled ? (
          <span className="self-start rounded-full bg-destructive px-3 py-1 text-sm font-bold text-destructive-foreground">{t.passenger.cancelled}</span>
        ) : departed ? (
          <span className="text-sm font-bold text-muted-foreground">{t.passenger.departed}</span>
        ) : (
          <Qr reservationId={reservation.id} label={t.passenger.qrLabel} />
        )}
      </div>
      {actions}
    </article>
  );
}
