import { formatNumber } from "@/lib/yalla/format";
import { Check } from "lucide-react";
import { TripRoute, TransportIcon } from "./bits";
import type { Horaire } from "@/lib/api";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

export function BookingHeader({ trip, step }: { trip: Pick<Horaire, "depart" | "arrivee" | "type">; step: number }) {
  const t = useT();
  return <header className="border-b-2 border-road/15 pb-6">
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-black text-road">{step === 0 ? t.passenger.bookTitle : step === 1 ? t.payment.title : t.passenger.bookedTitle}</h1>
          <TripRoute from={trip.depart} to={trip.arrivee} className="mt-2 text-lg font-bold text-ink" />
        </div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-road/30 bg-yalla px-2.5 py-2 text-sm font-bold text-road"><TransportIcon type={trip.type} className="size-4" />{t.transport[trip.type]}</span>
      </div>
      <ol aria-label={t.passenger.bookTitle} className="grid grid-cols-3 gap-2">
        {t.payment.steps.map((label, index) => <li key={label} aria-current={index === step ? "step" : undefined} className="flex min-w-0 items-center gap-2 text-sm font-bold text-road">
          <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border-2 border-road", index <= step ? "bg-road text-primary-foreground" : "bg-yalla text-road")}>{index < step ? <Check className="size-4" /> : formatNumber(index + 1)}</span>
          <span>{label}</span>
        </li>)}
      </ol>
    </div>
  </header>;
}