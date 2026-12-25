import type { JSX } from "react";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Circle, Phone, UserX } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import type { Horaire } from "@/lib/api";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/yalla/bits";
import { formatDay, formatTime, stationName } from "@/lib/yalla/format";
import { useT } from "@/lib/yalla/i18n";

// Who booked a trip, by seat, with whether each passenger has boarded.
export function SchedulePassengersDialog({ trip, onClose }: { trip: Horaire; onClose: () => void }): JSX.Element {
  const t = useT();
  const a = t.admin.schedules;
  const passengers = useQuery({ queryKey: ["admin", "passagers", trip.id], queryFn: () => api.passagers(trip.id) });
  const list = passengers.data ?? [];
  return (
    <Dialog open onOpenChange={(next) => { if (!next) {onClose();} }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black text-ink">{a.passengers}</DialogTitle>
          <DialogDescription>
            {stationName(trip.depart)} → {stationName(trip.arrivee)} · {formatDay(trip.date_depart)} · {formatTime(trip.date_depart)}
          </DialogDescription>
        </DialogHeader>
        {passengers.isPending && <LoadingBlock />}
        {passengers.isError && <ErrorBlock message={errorMessage(passengers.error, t)} onRetry={() => void passengers.refetch()} />}
        {passengers.isSuccess && list.length === 0 && <EmptyBlock icon={<UserX className="size-8" />} title={a.passengersEmpty} text="" />}
        {passengers.isSuccess && list.length > 0 && (
          <>
            <p className="font-bold text-ink">{t.driver.boardedCount(list.filter((p) => p.embarque).length, list.length)}</p>
            <ul className="space-y-2">
              {list.toSorted((x, y) => x.numero_place - y.numero_place).map((p) => {
                const name = `${p.prenom} ${p.nom}`;
                return (
                  <li key={p.reservation_id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border-2 border-asphalt bg-card p-3">
                    <span className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl bg-road text-primary-foreground" aria-label={t.driver.seatNumber(p.numero_place)}>
                      <span className="text-[10px] font-bold uppercase">{t.driver.seat}</span>
                      <span className="text-lg font-black leading-none">{p.numero_place}</span>
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold text-ink">{name}</p>
                      <p className="flex items-center gap-1 text-sm text-muted-foreground">
                        {p.embarque ? <CheckCircle2 className="size-4 shrink-0 text-valid" aria-hidden="true" /> : <Circle className="size-4 shrink-0" aria-hidden="true" />}
                        {p.embarque ? t.driver.boarded : t.driver.notBoarded}
                      </p>
                    </div>
                    {p.telephone !== "" && (
                      <a href={`tel:${p.telephone}`} aria-label={t.driver.call(name)} className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full border-2 border-asphalt px-3 text-sm font-bold text-ink hover:bg-yalla-tint">
                        <Phone className="size-4" aria-hidden="true" /><bdi>{p.telephone}</bdi>
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
