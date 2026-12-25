import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bus, SearchX, Wrench } from "lucide-react";
import { toast } from "sonner";
import { ApiError, api, errorMessage } from "@/lib/api";
import type { TransportType, VehiculeStatut } from "@/lib/api";
import { MECHANIC_STATUSES, MECHANIC_TYPES, countDown, filterVehicles, needsRepair, sortForMechanic } from "@/lib/yalla/mechanic";
import type { MechanicVehicle } from "@/lib/yalla/mechanic";
import { formatNumber } from "@/lib/yalla/format";
import { RepairDialog } from "@/components/yalla/repair-dialog";
import { ChoiceField, TextField } from "@/components/yalla/fields";
import { EmptyBlock, ErrorBlock, TransportIcon } from "@/components/yalla/bits";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

interface MechanicSearch { q?: string; type?: TransportType; status?: VehiculeStatut }

export const Route = createFileRoute("/mechanic/")({
  validateSearch: (search: Record<string, unknown>): MechanicSearch => {
    const q = search["q"];
    const type = MECHANIC_TYPES.find((x) => x === search["type"]);
    const status = MECHANIC_STATUSES.find((x) => x === search["status"]);
    return {
      ...(typeof q === "string" && q !== "" ? { q } : {}),
      ...(type === undefined ? {} : { type }),
      ...(status === undefined ? {} : { status }),
    };
  },
  component: MechanicVehicles,
});

const STATUS_TONE: Record<VehiculeStatut, string> = {
  en_panne: "bg-destructive text-destructive-foreground",
  maintenance: "bg-sun text-ink",
  hors_service: "bg-asphalt text-ink",
  actif: "bg-valid text-card",
};

function Counter({ label, value, tone }: { label: string; value: number | undefined; tone: string }) {
  return (
    <div className="min-w-0 rounded-3xl border-2 border-asphalt bg-card p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
        <span className={cn("size-3 shrink-0 rounded-full", tone)} aria-hidden="true" />
        <span className="min-w-0 break-words">{label}</span>
      </p>
      {value === undefined ? <Skeleton className="mt-2 h-9 w-12" /> : <p className="mt-1 text-4xl font-black text-ink">{formatNumber(value)}</p>}
    </div>
  );
}

function VehicleCard({ vehicle, onRepair }: { vehicle: MechanicVehicle; onRepair: () => void }) {
  const t = useT();
  const down = needsRepair(vehicle);
  return (
    <li className={cn("flex flex-col gap-3 rounded-3xl border-2 bg-card p-4", down ? "border-ink" : "border-asphalt")}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-black text-ink">
            <TransportIcon type={vehicle.type} className="size-5 shrink-0 text-road" />
            <bdi className="min-w-0 break-words">{vehicle.immatriculation}</bdi>
          </p>
          <p className="text-sm text-muted-foreground">
            {t.transport[vehicle.type]}{vehicle.numero ? ` · ${vehicle.numero}` : ""} · {t.admin.vehicles.seatsCount(vehicle.capacite)}
          </p>
        </div>
        <span className={cn("shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-black", STATUS_TONE[vehicle.statut])}>{t.admin.vehicles.statuses[vehicle.statut]}</span>
      </div>
      {down && (
        <Button size="sm" className="w-full sm:w-auto sm:self-start" onClick={onRepair} aria-label={`${t.mechanic.repair} · ${vehicle.immatriculation}`}>
          <Wrench aria-hidden="true" />{t.mechanic.repair}
        </Button>
      )}
    </li>
  );
}

function MechanicVehicles() {
  const t = useT();
  const m = t.mechanic;
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const vehicles = useQuery({ queryKey: ["mechanic", "vehicules"], queryFn: () => api.mechanicVehicules() });
  const [repairing, setRepairing] = useState<MechanicVehicle | null>(null);
  const [repairError, setRepairError] = useState("");
  const refresh = (): void => { void queryClient.invalidateQueries({ queryKey: ["mechanic"] }); };

  const repair = useMutation({
    mutationFn: (id: number) => api.repairVehicule(id),
    onSuccess: () => { toast.success(m.repaired); setRepairing(null); refresh(); },
    onError: (error) => {
      // Someone else already repaired it: say so and show the fresh list.
      if (error instanceof ApiError && error.status === 409) {
        toast.info(errorMessage(error, t, "vehicleRepaired"));
        setRepairing(null);
        refresh();
      } else {setRepairError(errorMessage(error, t));}
    },
  });

  function setFilters(change: { q?: string; type?: TransportType | undefined; status?: VehiculeStatut | undefined }): void {
    const next = { ...search, ...change };
    void navigate({
      to: ".", replace: true,
      search: { ...(next.q ? { q: next.q } : {}), ...(next.type ? { type: next.type } : {}), ...(next.status ? { status: next.status } : {}) },
    });
  }
  const filtering = search.q !== undefined || search.type !== undefined || search.status !== undefined;
  const all = vehicles.data === undefined ? undefined : sortForMechanic(vehicles.data);
  const counts = all === undefined ? undefined : countDown(all);
  const shown = all === undefined ? [] : filterVehicles(all, { type: search.type, status: search.status, query: search.q });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-4xl font-black text-ink">{m.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{m.intro}</p>
      </div>
      {!vehicles.isError && (
        <div className="grid grid-cols-2 gap-3">
          <Counter label={m.broken} value={counts?.broken} tone="bg-destructive" />
          <Counter label={m.maintenance} value={counts?.maintenance} tone="bg-sun" />
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <TextField label={m.search} type="search" placeholder={m.searchPlaceholder} value={search.q ?? ""} onChange={(e) => { setFilters({ q: e.target.value }); }} />
        <ChoiceField
          label={m.type} value={search.type ?? ""}
          choices={[{ value: "", label: m.allTypes }, ...MECHANIC_TYPES.map((type) => ({ value: type, label: t.transport[type] }))]}
          onChange={(e) => { const type = MECHANIC_TYPES.find((x) => x === e.target.value); setFilters(type === undefined ? { type: undefined } : { type }); }}
        />
        <ChoiceField
          label={m.status} value={search.status ?? ""}
          choices={[{ value: "", label: m.allStatuses }, ...MECHANIC_STATUSES.map((status) => ({ value: status, label: t.admin.vehicles.statuses[status] }))]}
          onChange={(e) => { const status = MECHANIC_STATUSES.find((x) => x === e.target.value); setFilters(status === undefined ? { status: undefined } : { status }); }}
        />
      </div>
      {vehicles.isPending && (
        <ul className="space-y-3" role="status" aria-label={t.common.loading}>
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className="space-y-3 rounded-3xl border-2 border-asphalt bg-card p-4">
              <div className="flex items-start justify-between gap-3"><Skeleton className="h-6 w-40" /><Skeleton className="h-6 w-20 rounded-full" /></div>
              <Skeleton className="h-4 w-52 max-w-full" />
            </li>
          ))}
        </ul>
      )}
      {vehicles.isError && <ErrorBlock message={errorMessage(vehicles.error, t)} onRetry={() => void vehicles.refetch()} />}
      {all?.length === 0 && <EmptyBlock icon={<Bus className="size-8" />} title={m.empty} text={m.emptyText} />}
      {all !== undefined && all.length > 0 && shown.length === 0 && (
        <div className="flex flex-col items-center gap-3">
          <div className="w-full"><EmptyBlock icon={<SearchX className="size-8" />} title={m.noMatch} text={m.noMatchText} /></div>
          {filtering && <Button variant="outline" size="sm" onClick={() => { void navigate({ to: ".", replace: true, search: {} }); }}>{m.clear}</Button>}
        </div>
      )}
      {shown.length > 0 && (
        <ul className="space-y-3">
          {shown.map((vehicle) => <VehicleCard key={vehicle.id} vehicle={vehicle} onRepair={() => { setRepairError(""); setRepairing(vehicle); }} />)}
        </ul>
      )}
      <RepairDialog
        open={repairing !== null} plate={repairing?.immatriculation ?? ""} busy={repair.isPending} error={repairError}
        onCancel={() => { setRepairing(null); }} onConfirm={() => { if (repairing !== null) {repair.mutate(repairing.id);} }}
      />
    </div>
  );
}
