import { useEffect, useRef, useState } from 'react';
import type { SubmitEvent } from 'react';
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { optionalId } from "@/lib/yalla/search";
import { useQuery } from "@tanstack/react-query";
import { Camera, CheckCircle2, ClipboardPaste, ImageUp, Keyboard, Loader2, XCircle } from "lucide-react";
import { api, demoScanCodes, USE_MOCK } from "@/lib/api";
import { scanOutcome } from '@/lib/yalla/driver';
import type { ScanOutcome } from '@/lib/yalla/driver';
import { driverTripsQuery } from "@/components/yalla/driver-live";
import { Button } from "@/components/ui/button";
import { formatTime } from "@/lib/yalla/format";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

type Method = "camera" | "photo" | "code";

export const Route = createFileRoute("/driver/scan")({
  validateSearch: z.object({ trip: optionalId }),
  component: ScanPage,
});

function ScanPage() {
  async function readPhoto(file: File): Promise<void> {
    setPhotoError("");
    const url = URL.createObjectURL(file);
    try {
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      const result = await new BrowserQRCodeReader().decodeFromImageUrl(url);
      await check(result.getText());
    } catch {
      setPhotoError(s.photoError);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const t = useT();
  const s = t.driver.scan;
  const { trip: tripId } = Route.useSearch();
  const trips = useQuery(driverTripsQuery);
  const trip = trips.data?.find((x) => x.id === tripId);
  const [method, setMethod] = useState<Method>("camera");
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [demo] = useState(() => (USE_MOCK ? demoScanCodes(tripId) : null));

  async function check(raw: string) {
    const value = raw.trim();
    if (!value || busy) {return;}
    setBusy(true);
    try {
      const result = await api.scanTicket(value);
      setOutcome(scanOutcome(result, null, tripId));
    } catch (error) {
      setOutcome(scanOutcome(null, error instanceof Error ? error : null));
    } finally {
      setBusy(false);
    }
  }

  function next() {
    setOutcome(null);
    setCode("");
    setCodeError("");
    setPhotoError("");
  }

  if (outcome) {return <Result outcome={outcome} onNext={next} />;}

  const tab = (value: Method, label: string, Icon: typeof Camera) => (
    <button
      type="button"
      role="tab"
      aria-selected={method === value}
      onClick={() =>{  setMethod(value); }}
      className={cn("flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-sm font-bold", method === value ? "bg-road text-primary-foreground" : "text-road hover:bg-road-tint")}
    >
      <Icon className="size-4" aria-hidden="true" /> {label}
    </button>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-black text-ink">{s.title}</h1>
        {trip && <p className="mt-1 font-bold text-muted-foreground">{s.forTrip(trip.depart, trip.arrivee, formatTime(trip.date_depart))}</p>}
      </div>
      <div role="tablist" aria-label={s.methodsLabel} className="flex gap-1 rounded-full border-2 border-road bg-card p-1">
        {tab("camera", s.camera, Camera)}
        {tab("photo", s.photo, ImageUp)}
        {tab("code", s.code, Keyboard)}
      </div>

      {busy && (
        <p className="flex items-center gap-2 font-bold text-ink" role="status">
          <Loader2 className="size-5 animate-spin" aria-hidden="true" /> {s.checking}
        </p>
      )}

      {method === "camera" && <CameraScanner onCode={(c) => void check(c)} paused={busy} />}

      {method === "photo" && (
        <div className="space-y-3 rounded-3xl border-2 border-asphalt bg-card p-5">
          <p className="text-sm text-muted-foreground">{s.photoHint}</p>
          <label className="inline-flex h-12 cursor-pointer items-center gap-2 rounded-full bg-road px-6 font-bold text-primary-foreground">
            <ImageUp className="size-5" aria-hidden="true" /> {s.choosePhoto}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file !== undefined) {void readPhoto(file);}
              }}
            />
          </label>
          {photoError && <p className="text-sm font-bold text-destructive" role="alert">{photoError}</p>}
        </div>
      )}

      {method === "code" && (
        <form
          className="space-y-3 rounded-3xl border-2 border-asphalt bg-card p-5"
          onSubmit={(e: SubmitEvent) => {
            e.preventDefault();
            if (!code.trim()) { setCodeError(s.codeRequired);; return;}
            setCodeError("");
            void check(code);
          }}
        >
          <label htmlFor="ticket-code" className="block font-bold text-ink">{s.codeLabel}</label>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <input
              id="ticket-code"
              value={code}
              onChange={(e) =>{  setCode(e.target.value); }}
              autoComplete="off"
              spellCheck={false}
              aria-describedby="ticket-code-hint"
              aria-invalid={codeError ? true : undefined}
              className="h-12 min-w-0 rounded-xl border-2 border-asphalt bg-background px-3 font-mono text-ink focus:border-road focus:outline-hidden"
            />
            <Button
              type="button"
              variant="outline"
              className="h-12"
              onClick={() => {
                // The clipboard needs HTTPS; when it is unavailable the field stays as it is.
                void navigator.clipboard.readText().then((text) => { setCode(text.trim()); return text; }, () => "");
              }}
            >
              <ClipboardPaste aria-hidden="true" /> {s.paste}
            </Button>
          </div>
          <p id="ticket-code-hint" className="text-sm text-muted-foreground">{s.codeHint}</p>
          {codeError && <p className="text-sm font-bold text-destructive" role="alert">{codeError}</p>}
          <Button type="submit" size="lg" disabled={busy}>{busy ? s.checking : s.check}</Button>
        </form>
      )}

      {demo && (
        <section className="rounded-3xl border-2 border-dashed border-road bg-road-tint p-4">
          <h2 className="font-black text-ink">{s.demoTitle}</h2>
          <p className="text-sm text-muted-foreground">{s.demoNote}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(["valid", "used", "cancelled", "wrongTrip", "invalid"] as const).map((k) => {
              const value = demo[k];
              if (value === null) {return null;}
              return (
                <Button key={k} type="button" variant="outline" size="sm" disabled={busy} onClick={() => void check(value)}>
                  {s.demo[k]}
                </Button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

// The camera only works on localhost or HTTPS.
function CameraScanner({ onCode, paused }: { onCode: (code: string) => void; paused: boolean }) {
  const s = useT().driver.scan;
  const video = useRef<HTMLVideoElement>(null);
  const controls = useRef<{ stop: () => void } | null>(null);
  const handler = useRef(onCode);
  const pausedRef = useRef(paused);
  useEffect(() => {
    handler.current = onCode;
    pausedRef.current = paused;
  });
  const [on, setOn] = useState(false);
  const [error, setError] = useState("");

  function stop() {
    controls.current?.stop();
    controls.current = null;
    setOn(false);
  }
  useEffect(() => stop, []);

  async function start() {
    setError("");
    try {
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      const reader = new BrowserQRCodeReader();
      if (video.current === null) {return;}
      controls.current = await reader.decodeFromVideoDevice(undefined, video.current, (result) => {
        if (result && !pausedRef.current) {
          stop();
          handler.current(result.getText());
        }
      });
      setOn(true);
    } catch {
      stop();
      setError(s.cameraError);
    }
  }

  return (
    <div className="space-y-3 rounded-3xl border-2 border-asphalt bg-card p-5">
      <div className="relative aspect-square w-full max-w-sm overflow-hidden rounded-2xl bg-ink">
        <video ref={video} aria-label={s.cameraPreview} className={cn("size-full object-cover", !on && "invisible")} muted playsInline />
        {!on && <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm font-bold text-white">{s.cameraIdle}</p>}
      </div>
      {on && <p className="text-sm text-muted-foreground">{s.cameraHint}</p>}
      {error && <p className="text-sm font-bold text-destructive" role="alert">{error}</p>}
      {on ? (
        <Button type="button" variant="outline" size="lg" onClick={stop}>{s.stopCamera}</Button>
      ) : (
        <Button type="button" size="lg" onClick={() => void start()}><Camera aria-hidden="true" /> {s.startCamera}</Button>
      )}
    </div>
  );
}

function Result({ outcome, onNext }: { outcome: ScanOutcome; onNext: () => void }) {
  const t = useT();
  const s = t.driver.scan;
  const valid = outcome.kind === "valid";
  return (
    <div
      role="alert"
      className={cn("flex min-h-[60vh] flex-col items-center justify-center gap-4 rounded-3xl p-8 text-center text-white", valid ? "bg-valid" : outcome.kind === "error" ? "bg-ink" : "bg-destructive")}
    >
      {valid ? <CheckCircle2 className="size-24" aria-hidden="true" /> : <XCircle className="size-24" aria-hidden="true" />}
      <p className="text-5xl font-black">{valid ? s.valid : outcome.kind === "error" ? s.couldNotCheck : s.notValid}</p>
      {outcome.kind === "valid" && (
        <>
          <p className="text-2xl font-bold">{outcome.passager}</p>
          <p className="text-3xl font-black">{t.driver.seatNumber(outcome.seat)}</p>
          <p className="font-bold">{s.scannedAt(formatTime(outcome.at))}</p>
        </>
      )}
      {outcome.kind === "notValid" && <p className="text-xl font-bold">{s.reasons[outcome.reason]}</p>}
      {outcome.kind === "error" && <p className="text-xl font-bold">{t.errors.network}</p>}
      <Button type="button" size="lg" variant="outline" className="mt-4 h-14 bg-white px-10 text-lg text-ink" onClick={onNext} autoFocus>
        {outcome.kind === "error" ? s.tryAgain : s.scanNext}
      </Button>
    </div>
  );
}
