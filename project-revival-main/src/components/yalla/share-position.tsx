import { useEffect, useRef, useState } from "react";
import type { JSX } from "react";
import { LocateFixed, Minus, Plus } from "lucide-react";
import { api, USE_MOCK } from "@/lib/api";
import type { DriverHoraire } from "@/lib/api";
import { clampFreeSeats, LOUAGE_POLL_MS, vehicleCapacity } from "@/lib/yalla/louage";
import { shareIssue, vehiclesOf } from "@/lib/yalla/driver";
import type { ShareIssue } from "@/lib/yalla/driver";
import { Switch } from "@/components/ui/switch";
import { formatTime } from "@/lib/yalla/format";
import { useT } from "@/lib/yalla/i18n";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type LocationIssue = ShareIssue | null;
interface Coordinates { latitude: number; longitude: number }

// `trips` is sorted by departure; the position is sent for the vehicle of the chosen trip.
export function SharePositionCard({ trips }: { trips: Array<DriverHoraire> }): JSX.Element {
  const t = useT().driver.share;
  const vehicles = vehiclesOf(trips);
  const [chosen, setChosen] = useState<number | null>(null);
  const vehicle = vehicles.find((v) => v.id === chosen) ?? vehicles[0];
  const trip = vehicle?.trip;
  const vehicleId = vehicle?.id;
  const capacity = vehicleCapacity(trip);
  const capacityKnown = trip !== undefined && trip.reservations_confirmees !== null;
  const [sharing, setSharing] = useState(false);
  const [inService, setInService] = useState(true);
  const [picked, setPicked] = useState<number | null>(null);
  const seats = clampFreeSeats(picked ?? trip?.places_libres ?? 0, capacity);
  const [since, setSince] = useState<number | null>(null);
  const [issue, setIssue] = useState<LocationIssue>(null);
  const seatsRef = useRef(seats);
  const inServiceRef = useRef(inService);
  const publishRef = useRef<() => void>(() => {});

  useEffect(() => { seatsRef.current = seats; inServiceRef.current = inService; }, [seats, inService]);
  useEffect(() => {
    let active = true;
    let hasFix = false;
    let latest: Coordinates | null = null;
    let watchId: number | null = null;
    let interval: number | null = null;
    let demoSteps = 0;

    // Demo mode goes through the same call: its fake API answers without any network request.
    const publish = (): void => {
      if (latest === null || vehicleId === undefined) {return;}
      const position: Coordinates = latest;
      void api.sendPosition({ vehicule_id: vehicleId, ...position, places_libres: seatsRef.current, en_service: inServiceRef.current }).catch((error: unknown) => {
        if (!active) {return;}
        const problem = shareIssue(error);
        setIssue(problem);
        // 403: the vehicle belongs to another driver, so retrying every 10 seconds is pointless.
        if (problem === "notAssigned") { setSharing(false); setSince(null); }
      });
    };

    if (sharing) {
      publishRef.current = publish;
      if (USE_MOCK) {
        latest = { latitude: 36.8065, longitude: 10.1815 };
        publish();
      } else {
        watchId = navigator.geolocation.watchPosition(
          (position) => {
            latest = { latitude: position.coords.latitude, longitude: position.coords.longitude };
            setIssue(null);
            if (!hasFix) {
              hasFix = true;
              publish();
            }
          },
          (error) => {
            if (active) {setIssue(error.code === error.PERMISSION_DENIED ? "permission" : "signal");}
          },
          { enableHighAccuracy: true, maximumAge: LOUAGE_POLL_MS, timeout: 15_000 },
        );
      }

      interval = window.setInterval(() => {
        if (USE_MOCK) {
          demoSteps += 1;
          latest = { latitude: 36.8065 + demoSteps * 0.0001, longitude: 10.1815 + demoSteps * 0.0001 };
        }
        publish();
      }, LOUAGE_POLL_MS);
    }

    return () => {
      active = false;
      publishRef.current = () => {};
      if (interval !== null) {window.clearInterval(interval);}
      if (watchId !== null) {navigator.geolocation.clearWatch(watchId);}
    };
  }, [sharing, vehicleId]);

  function toggleSharing(): void {
    if (sharing) {
      setSharing(false);
      setSince(null);
      setIssue(null);
      return;
    }
    setIssue(null);
    if (!USE_MOCK && !window.isSecureContext) {
      setIssue("https");
      return;
    }
    if (!USE_MOCK && !("geolocation" in navigator)) {
      setIssue("signal");
      return;
    }
    setSince(Date.now());
    setSharing(true);
  }

  const issueText = issue === "permission" ? t.permissionRefused
    : issue === "signal" ? t.noSignal
      : issue === "https" ? t.https
        : issue === "notAssigned" ? t.notAssigned
          : issue === "send" ? t.sendError : null;

  function changeService(value: boolean): void {
    setInService(value);
    inServiceRef.current = value;
    publishRef.current();
  }

  function changeVehicle(id: number): void {
    setChosen(id);
    setPicked(null);
    setSharing(false);
    setSince(null);
    setIssue(null);
  }

  return (
    <section className="rounded-3xl border-2 border-ink bg-card p-4 shadow-[4px_4px_0_var(--ink)]" aria-labelledby="share-position-title">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-yalla text-ink">
          <LocateFixed className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id="share-position-title" className="text-xl font-black text-ink">{t.title}</h2>
          <p className="text-sm text-muted-foreground">{trip === undefined ? t.noVehicle : t.intro}</p>
        </div>
      </div>
      {vehicles.length > 1 && (
        <label className="mt-4 block">
          <span className="font-bold text-ink">{t.vehicle}</span>
          <select
            value={vehicleId}
            onChange={(e) => { changeVehicle(Number(e.target.value)); }}
            className="mt-1 h-12 w-full min-w-0 rounded-xl border-2 border-asphalt bg-background px-3 text-ink focus:border-road focus:outline-hidden"
          >
            {vehicles.map((v) => <option key={v.id} value={v.id}>{t.vehicleOption(v.id, v.ligne)}</option>)}
          </select>
        </label>
      )}
      <Button
        type="button"
        role="switch"
        aria-checked={sharing}
        disabled={trip === undefined || capacity === 0}
        onClick={toggleSharing}
        className={cn("mt-4 h-14 w-full justify-between px-5 text-lg", sharing && "bg-valid text-ink hover:bg-valid/90")}
      >
        <span>{t.title}</span>
        <span className="rounded-full bg-card px-3 py-1 text-sm text-ink">{sharing ? t.on : t.off}</span>
      </Button>
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <label htmlFor="in-service" className="min-w-0">
          <span className="block font-bold text-ink">{t.inService}</span>
          <span className="block text-sm text-muted-foreground">{t.inServiceHint}</span>
        </label>
        <Switch id="in-service" checked={inService} onCheckedChange={changeService} disabled={trip === undefined} className="h-7 w-12 data-[state=checked]:bg-valid [&>span]:size-6 [&>span]:data-[state=checked]:translate-x-5 rtl:[&>span]:data-[state=checked]:-translate-x-5" />
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <div>
          <p className="font-bold text-ink">{t.freeSeats}</p>
          {capacityKnown && <p className="text-sm text-muted-foreground">{t.capacity(capacity)}</p>}
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon" aria-label={t.removeSeat} disabled={seats === 0}
            onClick={() => { setPicked(clampFreeSeats(seats - 1, capacity)); }}>
            <Minus aria-hidden="true" />
          </Button>
          <output aria-live="polite" aria-label={t.freeSeats} className="w-8 text-center text-2xl font-black text-ink">{seats}</output>
          <Button type="button" variant="outline" size="icon" aria-label={t.addSeat} disabled={seats >= capacity}
            onClick={() => { setPicked(clampFreeSeats(seats + 1, capacity)); }}>
            <Plus aria-hidden="true" />
          </Button>
        </div>
      </div>
      {sharing && since !== null && <p className="mt-3 font-bold text-road">{t.since(formatTime(new Date(since).toISOString()))}</p>}
      {USE_MOCK && sharing && <p className="mt-1 text-sm text-muted-foreground">{t.demo}</p>}
      {issueText !== null && <p role="alert" className="mt-3 rounded-2xl bg-yalla-tint p-3 font-bold text-ink">{issueText}</p>}
    </section>
  );
}
