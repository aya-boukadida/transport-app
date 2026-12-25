import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from '@/lib/api';
import type { DriverHoraire, Passager } from '@/lib/api';
import { LIVE_TRIPS_MAX, newPassengers } from "@/lib/yalla/driver";
import { useT } from "@/lib/yalla/i18n";

// This is polling, not push: the backend has no notifications, so we ask every 10 seconds.
export const POLL_MS = 10_000;

export interface Live { newIds: Record<number, Array<number>>; totalNew: number; markSeen: (tripId: number) => void }
const LiveContext = createContext<Live>({ newIds: {}, totalNew: 0, markSeen: () => {} });
export const useDriverLive = (): Live => useContext(LiveContext);

export const driverTripsQuery = { queryKey: ["driver", "trips"], queryFn: (): Promise<Array<DriverHoraire>> => api.chauffeurHoraires(), refetchInterval: POLL_MS };

export function DriverLiveProvider({ children }: { children: ReactNode }): JSX.Element {
  const t = useT();
  const trips = useQuery(driverTripsQuery);
  const previous = useRef<Record<number, Array<Passager>>>({});
  const [newIds, setNewIds] = useState<Record<number, Array<number>>>({});

  useEffect(() => {
    const list = (trips.data ?? []).slice(0, LIVE_TRIPS_MAX);
    let stop = false;
    async function pollTrip(trip: DriverHoraire): Promise<void> {
      try {
        const current = await api.passagers(trip.id);
        if (stop) {return;}
        const added = newPassengers(previous.current[trip.id], current);
        previous.current[trip.id] = current;
        if (added.length > 0) {
          setNewIds((m) => ({ ...m, [trip.id]: [...(m[trip.id] ?? []), ...added.map((p) => p.reservation_id)] }));
          for (const p of added) {toast(t.driver.newPassenger(p.numero_place, trip.depart, trip.arrivee));}
        }
      } catch {
        // Keep polling; the trips list shows errors.
      }
    }
    function poll(): void {
      void Promise.all(list.map((trip) => pollTrip(trip)));
    }
    poll();
    const id = setInterval(poll, POLL_MS);
    return () => { stop = true; clearInterval(id); };
  }, [trips.data, t]);

  const markSeen = useCallback((tripId: number) =>{  setNewIds((m) => ((m[tripId]?.length ?? 0) > 0 ? { ...m, [tripId]: [] } : m)); }, []);
  const totalNew = Object.values(newIds).reduce((n, ids) => n + ids.length, 0);
  return <LiveContext.Provider value={{ newIds, totalNew, markSeen }}>{children}</LiveContext.Provider>;
}
