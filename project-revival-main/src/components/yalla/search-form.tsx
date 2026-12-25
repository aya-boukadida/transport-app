import { stationName } from "@/lib/yalla/format";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowDownUp, Search } from "lucide-react";
import { TransportIcon } from "./bits";
import { TextField } from "./fields";
import { Button } from "@/components/ui/button";
import type { Station, TransportType } from "@/lib/api";
import { tunisDayKey } from "@/lib/yalla/format";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";
import { ChevronDown } from "lucide-react";
import { useId } from "react";
import { stationFor } from "@/lib/yalla/popular";

export interface SearchParams { depart: number; arrivee: number; date: string; type?: TransportType }

const TYPES: (TransportType | undefined)[] = [undefined, "train", "bus", "louage"];

function StationSelect({ label, stations, value, onChange }: { label: string; stations: Station[]; value: number; onChange: (id: number) => void }) {
  const id = useId();
  useT();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-ink">{label}</label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="h-13 w-full appearance-none rounded-2xl border-2 border-asphalt bg-card ps-4 pe-12 text-base text-ink outline-hidden hover:border-ink/40 focus-visible:border-road focus-visible:ring-4 focus-visible:ring-road/15"
        >
          {stations.map((s) => (
            <option key={s.id} value={s.id}>{stationName(s.nom)}</option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute inset-y-0 end-4 my-auto size-5 text-road" aria-hidden="true" />
      </div>
    </div>
  );
}

export function SearchForm({ stations, busy, onSearch, initialFrom = "", initialTo = "" }: { stations: Station[]; busy: boolean; onSearch: (params: SearchParams) => void; initialFrom?: string; initialTo?: string }) {
  const t = useT();
  const [now] = useState(() => Date.now());
  const today = tunisDayKey(now);
  const lastDay = tunisDayKey(now + 30 * 86_400_000);
  const [depart, setDepart] = useState(stationFor(stations, initialFrom)?.id ?? stations[0]?.id ?? 0);
  const [arrivee, setArrivee] = useState(stationFor(stations, initialTo)?.id ?? stations[1]?.id ?? 0);
  const [date, setDate] = useState(today);
  const [type, setType] = useState<TransportType | undefined>(undefined);
  const [error, setError] = useState<"" | "sameStation" | "pastDate">("");

  useEffect(() => {
    if (!depart && stations[0]) setDepart(stations[0].id);
    if (!arrivee && stations[1]) setArrivee(stations[1].id);
  }, [stations, depart, arrivee]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (depart === arrivee) return setError("sameStation");
    if (!date || date < today) return setError("pastDate");
    setError("");
    onSearch(type ? { depart, arrivee, date, type } : { depart, arrivee, date });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-[2rem] bg-yalla-tint p-5 sm:p-6" noValidate>
      <div className="grid items-end gap-3 sm:grid-cols-[1fr_auto_1fr]">
        <StationSelect label={t.passenger.from} stations={stations} value={depart} onChange={setDepart} />
        <Button type="button" variant="white" size="icon" onClick={() => { setDepart(arrivee); setArrivee(depart); }} aria-label={t.passenger.swap} className="justify-self-center">
          <ArrowDownUp aria-hidden="true" />
        </Button>
        <StationSelect label={t.passenger.to} stations={stations} value={arrivee} onChange={setArrivee} />
      </div>
      <TextField type="date" label={t.passenger.date} value={date} min={today} max={lastDay} onChange={(e) => setDate(e.target.value)} {...(error ? { error: t.passenger[error] } : {})} />
      <div role="group" aria-label={`${t.transport.train}, ${t.transport.bus}, ${t.transport.louage}`} className="flex flex-wrap gap-2">
        {TYPES.map((value) => {
          const active = type === value;
          return (
            <Button
              key={value ?? "all"}
              type="button"
              aria-pressed={active}
              onClick={() => setType(value)}
              className={cn(
                "inline-flex h-11 items-center gap-2 rounded-full border-2 px-4 text-sm font-bold transition-colors",
                active ? "border-road bg-road text-primary-foreground" : "border-road bg-card text-road hover:bg-road-tint",
              )}
            >
              {value && <TransportIcon type={value} className="size-4" />}
              {value ? t.transport[value] : t.passenger.allTypes}
            </Button>
          );
        })}
      </div>
      <Button type="submit" size="lg" disabled={busy}>
        <Search aria-hidden="true" />
        {busy ? t.passenger.searching : t.passenger.search}
      </Button>
    </form>
  );
}
