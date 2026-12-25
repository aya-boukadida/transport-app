import { useEffect, useMemo, useRef, useState } from "react";
import type { JSX } from "react";
import { divIcon, latLng, latLngBounds } from "leaflet";
import type { Map as LeafletMap, Marker as LeafletMarker } from "leaflet";
import { setWorkerUrl } from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import { LocateFixed, Maximize2, Minimize2, RotateCcw } from "lucide-react";
import { MapContainer, Marker, Popup, Tooltip, useMap } from "react-leaflet";
import type { Louage } from "@/lib/api";
import { isStale, seatTone, secondsSince, spreadLouages } from "@/lib/yalla/louage";
import type { MapFocus, PositionedLouage } from "@/lib/yalla/louage";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const TUNISIA_CENTER: [number, number] = [34, 9.5];
const BASEMAP_STYLE = "https://tiles.openfreemap.org/styles/bright";

interface LocationRequest { latitude: number; longitude: number; version: number }

function fitVisible(map: LeafletMap, positioned: Array<PositionedLouage>): void {
  const first = positioned[0];
  if (first === undefined) {
    map.setView(TUNISIA_CENTER, 6, { animate: false });
    return;
  }
  if (positioned.length === 1) {
    map.setView([first.latitude, first.longitude], 12, { animate: false });
    return;
  }
  map.fitBounds(latLngBounds(positioned.map((item) => latLng(item.latitude, item.longitude))), {
    padding: [36, 36], maxZoom: 13, animate: false,
  });
}

function VectorBasemap(): null {
  const map = useMap();
  const t = useT();
  useEffect(() => {
    setWorkerUrl(maplibreWorkerUrl);
    const layer = maplibreGL({
      style: BASEMAP_STYLE,
      attributionControl: { customAttribution: t.louages.mapCredit },
    });
    layer.addTo(map);
    return () => { map.removeLayer(layer); };
  }, [map, t]);
  return null;
}

function ViewController({ positioned, filterKey, focus, resetVersion, fullScreen, locationRequest, touchDevice, touchActive }: {
  positioned: Array<PositionedLouage>;
  filterKey: string;
  focus: MapFocus | null;
  resetVersion: number;
  fullScreen: boolean;
  locationRequest: LocationRequest | null;
  touchDevice: boolean;
  touchActive: boolean;
}): null {
  const map = useMap();
  const current = useRef(positioned);

  useEffect(() => { current.current = positioned; }, [positioned]);
  useEffect(() => { fitVisible(map, current.current); }, [map, filterKey, resetVersion]);
  useEffect(() => {
    if (focus === null) {return;}
    const selected = current.current.find((item) => item.louage.vehicule_id === focus.id);
    if (selected !== undefined) {
      map.setView([selected.latitude, selected.longitude], Math.max(12, map.getZoom()), { animate: true });
    }
  }, [focus, map]);
  useEffect(() => {
    if (locationRequest !== null) {
      map.setView([locationRequest.latitude, locationRequest.longitude], Math.max(14, map.getZoom()), { animate: true });
    }
  }, [locationRequest, map]);
  useEffect(() => {
    const timer = window.setTimeout(() => { map.invalidateSize(); }, 60);
    return () => { window.clearTimeout(timer); };
  }, [fullScreen, map]);
  useEffect(() => {
    if (touchDevice && !touchActive) {map.dragging.disable();}
    else {map.dragging.enable();}
  }, [map, touchActive, touchDevice]);
  return null;
}

function LouageMarker({ item, selected, focusVersion, now, onSelect }: {
  item: PositionedLouage;
  selected: boolean;
  focusVersion: number;
  now: number;
  onSelect: (id: number) => void;
}): JSX.Element {
  const t = useT();
  const markerRef = useRef<LeafletMarker>(null);
  const { louage } = item;
  const seconds = secondsSince(louage.horodatage, now);
  const stale = isStale(louage.horodatage, now);
  const tone = seatTone(louage.places_libres);

  useEffect(() => {
    if (selected) {markerRef.current?.openPopup();}
  }, [focusVersion, selected]);

  return (
    <Marker
      ref={markerRef}
      position={[item.latitude, item.longitude]}
      title={louage.immatriculation}
      alt={t.louages.markerLabel(louage.immatriculation, louage.places_libres)}
      icon={divIcon({
        className: cn(
          "yalla-louage-marker",
          `yalla-louage-marker--${tone}`,
          stale && "yalla-louage-marker--stale",
          selected && "yalla-louage-marker--selected",
        ),
        html: `<span>${louage.places_libres}</span>`,
        iconSize: selected ? [52, 52] : [40, 40],
        iconAnchor: selected ? [26, 26] : [20, 20],
      })}
      eventHandlers={{ click: () => { onSelect(louage.vehicule_id); } }}
    >
      <Popup>
        <div className="min-w-48 text-sm text-ink">
          <p className="mb-2 text-base font-black"><span className="sr-only">{t.louages.plate}: </span>{louage.immatriculation}</p>
          <dl className="space-y-1">
            <div className="flex justify-between gap-4"><dt className="font-bold">{t.louages.line}</dt><dd>{louage.ligne}</dd></div>
            <div className="flex justify-between gap-4"><dt className="font-bold">{t.louages.route}</dt><dd>{louage.depart} → {louage.arrivee}</dd></div>
            <div className="flex justify-between gap-4"><dt className="font-bold">{t.louages.price}</dt><dd>{t.passenger.price(louage.tarif)}</dd></div>
            <div className="flex justify-between gap-4"><dt className="font-bold">{t.louages.freeSeats}</dt><dd>{louage.places_libres}</dd></div>
          </dl>
          <p className="mt-2 border-t border-asphalt pt-2 text-xs text-muted-foreground">
            {stale ? t.louages.lastSeen(Math.max(2, Math.floor(seconds / 60))) : t.louages.updated(seconds)}
          </p>
        </div>
      </Popup>
    </Marker>
  );
}

export function LouageMap({ louages, focus, filterKey, onSelect }: {
  louages: Array<Louage>;
  focus: MapFocus | null;
  filterKey: string;
  onSelect: (id: number) => void;
}): JSX.Element {
  const t = useT();
  const [fullScreen, setFullScreen] = useState(false);
  const [resetVersion, setResetVersion] = useState(0);
  const [touchDevice, setTouchDevice] = useState(false);
  const [touchActive, setTouchActive] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);
  const [locationRequest, setLocationRequest] = useState<LocationRequest | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const positioned = useMemo(() => spreadLouages(louages), [louages]);

  useEffect(() => {
    const interval = window.setInterval(() => { setNow(Date.now()); }, 1000);
    return () => { window.clearInterval(interval); };
  }, []);
  useEffect(() => {
    const query = window.matchMedia("(pointer: coarse)");
    const update = (): void => {
      setTouchDevice(query.matches);
      if (!query.matches) {setTouchActive(false);}
    };
    update();
    query.addEventListener("change", update);
    return () => { query.removeEventListener("change", update); };
  }, []);
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {setFullScreen(false);}
    };
    if (fullScreen) {
      document.body.style.overflow = "hidden";
      document.addEventListener("keydown", onKeyDown);
    }
    return () => {
      if (fullScreen) {
        document.body.style.overflow = previousOverflow;
        document.removeEventListener("keydown", onKeyDown);
      }
    };
  }, [fullScreen]);

  function showLocation(): void {
    setLocationMessage(null);
    if (!("geolocation" in navigator)) {
      setLocationMessage(t.louages.locationError);
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocationRequest((previous) => ({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          version: (previous?.version ?? 0) + 1,
        }));
        setLocating(false);
      },
      () => {
        setLocationMessage(t.louages.locationError);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );
  }

  return (
    <>
      <div className={cn(
        "relative h-[60vh] min-h-[360px] w-full overflow-hidden rounded-3xl border-2 border-ink bg-road-tint shadow-[4px_4px_0_var(--ink)] md:h-[70vh]",
        fullScreen && "fixed inset-0 z-[1200] h-dvh min-h-0 rounded-none border-0 shadow-none md:h-dvh",
      )}>
        <MapContainer
          center={TUNISIA_CENTER}
          zoom={6}
          minZoom={6}
          maxZoom={16}
          scrollWheelZoom={false}
          className="h-full w-full"
        >
          <VectorBasemap />
          <ViewController
            positioned={positioned}
            filterKey={filterKey}
            focus={focus}
            resetVersion={resetVersion}
            fullScreen={fullScreen}
            locationRequest={locationRequest}
            touchDevice={touchDevice}
            touchActive={touchActive}
          />
          {positioned.map((item) => (
            <LouageMarker
              key={item.louage.vehicule_id}
              item={item}
              selected={focus?.id === item.louage.vehicule_id}
              focusVersion={focus?.version ?? 0}
              now={now}
              onSelect={onSelect}
            />
          ))}
          {locationRequest !== null && (
            <Marker
              position={[locationRequest.latitude, locationRequest.longitude]}
              icon={divIcon({ className: "yalla-user-location", html: "<span></span>", iconSize: [22, 22], iconAnchor: [11, 11] })}
            >
              <Tooltip>{t.louages.yourLocation}</Tooltip>
            </Marker>
          )}
        </MapContainer>

        <div className="absolute right-3 top-3 z-[1100] flex flex-col items-end gap-2">
          <Button type="button" variant="white" className="min-h-11 px-4" onClick={() => { setFullScreen((value) => !value); }}>
            {fullScreen ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
            {fullScreen ? t.louages.close : t.louages.fullScreen}
          </Button>
          <Button type="button" variant="white" className="min-h-11 px-4" onClick={() => { setResetVersion((value) => value + 1); }}>
            <RotateCcw aria-hidden="true" />{t.louages.resetView}
          </Button>
        </div>
        <Button
          type="button"
          variant="white"
          className="absolute bottom-8 left-3 z-[1100] min-h-11 px-4"
          disabled={locating}
          onClick={showLocation}
        >
          <LocateFixed aria-hidden="true" />{locating ? t.louages.locating : t.louages.showMyLocation}
        </Button>

        {touchDevice && !touchActive && (
          <div className="absolute inset-0 z-[1000] flex items-center justify-center bg-ink/10 p-4">
            <Button type="button" variant="white" className="min-h-11" onClick={() => { setTouchActive(true); }}>
              {t.louages.tapToUse}
            </Button>
          </div>
        )}
        {touchDevice && touchActive && (
          <Button type="button" variant="white" className="absolute left-3 top-3 z-[1100] min-h-11 px-4" onClick={() => { setTouchActive(false); }}>
            {t.louages.done}
          </Button>
        )}
      </div>
      {locationMessage !== null && <p role="alert" className="mt-3 text-sm font-bold text-destructive">{locationMessage}</p>}
    </>
  );
}
