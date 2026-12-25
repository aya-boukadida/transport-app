import { stationName } from "@/lib/yalla/format";
import type { ReactNode } from "react";
import { ArrowRight, Bus, CarFront, Loader2, TrainFront, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { TransportType } from "@/lib/api";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

export function TransportIcon({ type, className }: { type: TransportType; className?: string }) {
  const Icon = type === "train" ? TrainFront : type === "bus" ? Bus : CarFront;
  return <Icon className={className} aria-hidden="true" />;
}

export function TripRoute({ from, to, className }: { from: string; to: string; className?: string }) {
  const t = useT();
  return (
    <p className={cn("flex flex-wrap items-center gap-2", className)}>
      <span>{stationName(from)}</span>
      <ArrowRight className="size-5 shrink-0 rtl:rotate-180" aria-label={t.common.to} />
      <span>{stationName(to)}</span>
    </p>
  );
}

export function SeatsLight({ seatsLeft }: { seatsLeft: number }) {
  const t = useT();
  const tone = seatsLeft <= 0 ? "bg-destructive" : seatsLeft <= 3 ? "bg-sun" : "bg-valid";
  const label = seatsLeft <= 0 ? t.seats.full : seatsLeft <= 3 ? t.seats.few(seatsLeft) : t.seats.many(seatsLeft);
  return (
    <span className="inline-flex items-center gap-2 text-sm font-bold text-ink">
      <span className={cn("size-3 rounded-full", tone)} aria-hidden="true" />
      {label}
    </span>
  );
}

export function LoadingBlock() {
  const t = useT();
  return (
    <div role="status" className="flex items-center justify-center gap-3 py-12 font-bold text-road">
      <Loader2 className="size-6 animate-spin motion-reduce:animate-none" aria-hidden="true" />
      {t.common.loading}
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry: () => void }) {
  const t = useT();
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-[1.75rem] bg-yalla-tint p-6 text-center">
      <TriangleAlert className="size-8 text-ink" aria-hidden="true" />
      <p className="font-bold text-ink">{message}</p>
      <Button variant="outline" onClick={onRetry}>
        {t.driver.retry}
      </Button>
    </div>
  );
}

export function EmptyBlock({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-[1.75rem] border-2 border-dashed border-asphalt p-8 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-yalla text-ink">{icon}</span>
      <p className="text-lg font-extrabold text-ink">{title}</p>
      <p className="text-muted-foreground">{text}</p>
    </div>
  );
}
