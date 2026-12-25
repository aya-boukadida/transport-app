import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bus, Pencil, Plus, Trash2, TriangleAlert, UserPlus, Wrench } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import type { TransportType, Vehicule, VehiculeInput, VehiculeStatut } from "@/lib/api";
import { hasErrors, validateVehicle } from "@/lib/yalla/admin";
import type { FieldErrors } from "@/lib/yalla/admin";
import { AdminDialog } from "@/components/yalla/admin-dialog";
import { ConfirmDelete } from "@/components/yalla/confirm-dialog";
import { VehicleAssignDialog } from "@/components/yalla/vehicle-assign-dialog";
import { ChoiceField, TextField } from "@/components/yalla/fields";
import { EmptyBlock, ErrorBlock, LoadingBlock, TransportIcon } from "@/components/yalla/bits";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/vehicles")({ component: VehiclesPage });

const TYPES: ReadonlyArray<TransportType> = ["train", "bus", "louage"];
const STATUSES: ReadonlyArray<VehiculeStatut> = ["actif", "en_panne", "maintenance", "hors_service"];
const STATUS_TONE: Record<VehiculeStatut, string> = {
  actif: "bg-valid text-card",
  en_panne: "bg-destructive text-destructive-foreground",
  maintenance: "bg-sun text-ink",
  hors_service: "bg-asphalt text-ink",
};
interface VehicleForm { immatriculation: string; type: TransportType; numero: string; seats: string; statut: VehiculeStatut }
const EMPTY: VehicleForm = { immatriculation: "", type: "bus", numero: "", seats: "30", statut: "actif" };

function VehicleRow({ vehicle, busy, onEdit, onDelete, onAssign, onStatus }: {
  vehicle: Vehicule;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onAssign: () => void;
  onStatus: (statut: "en_panne" | "actif") => void;
}) {
  const t = useT();
  const a = t.admin.vehicles;
  const active = vehicle.statut === "actif";
  const hasDriver = vehicle.chauffeur_id !== undefined && vehicle.chauffeur_id !== null;
  return (
    <li className={cn("flex flex-col gap-3 rounded-3xl border-2 bg-card p-4", active ? "border-asphalt" : "border-dashed border-asphalt")}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-black text-ink">
            <TransportIcon type={vehicle.type} className="size-5 shrink-0 text-road" />
            <bdi className="truncate">{vehicle.immatriculation}</bdi>
          </p>
          <p className="text-sm text-muted-foreground">
            {t.transport[vehicle.type]}{vehicle.numero ? ` · ${vehicle.numero}` : ""} · {a.seatsCount(vehicle.capacite)} · {hasDriver ? a.driverAssigned : a.noDriver}
          </p>
        </div>
        <span className={cn("shrink-0 rounded-full px-3 py-1 text-xs font-black", STATUS_TONE[vehicle.statut])}>{a.statuses[vehicle.statut]}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" disabled={busy} onClick={() => { onStatus(active ? "en_panne" : "actif"); }}>
          {active ? <TriangleAlert aria-hidden="true" /> : <Wrench aria-hidden="true" />}
          {active ? a.declareBreakdown : a.backToActive}
        </Button>
        <Button variant="outline" size="sm" onClick={onAssign}><UserPlus aria-hidden="true" />{a.assign}</Button>
        <Button variant="outline" size="sm" onClick={onEdit} aria-label={`${t.admin.edit} ${vehicle.immatriculation}`}><Pencil aria-hidden="true" />{t.admin.edit}</Button>
        <Button variant="outline" size="sm" onClick={onDelete} aria-label={`${t.admin.delete} ${vehicle.immatriculation}`}><Trash2 aria-hidden="true" />{t.admin.delete}</Button>
      </div>
    </li>
  );
}

function VehiclesPage() {
  const t = useT();
  const a = t.admin.vehicles;
  const queryClient = useQueryClient();
  const vehicles = useQuery({ queryKey: ["admin", "vehicules"], queryFn: () => api.adminVehicules() });
  const [editing, setEditing] = useState<Vehicule | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<VehicleForm>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors<"immatriculation" | "capacite">>({});
  const [formError, setFormError] = useState("");
  const [removing, setRemoving] = useState<Vehicule | null>(null);
  const [removeError, setRemoveError] = useState("");
  const [assigning, setAssigning] = useState<Vehicule | null>(null);
  const refresh = (): void => { void queryClient.invalidateQueries({ queryKey: ["admin"] }); };

  const save = useMutation({
    mutationFn: (input: VehiculeInput) => (editing === null ? api.createVehicule(input) : api.updateVehicule(editing.id, input)),
    onSuccess: () => { toast.success(t.admin.saved); setOpen(false); refresh(); },
    onError: (error) => { setFormError(errorMessage(error, t)); },
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteVehicule(id),
    onSuccess: () => { toast.success(t.admin.deleted); setRemoving(null); refresh(); },
    onError: (error) => { setRemoveError(errorMessage(error, t, "vehicleDelete")); },
  });
  const status = useMutation({
    mutationFn: (change: { id: number; statut: "en_panne" | "actif" }) => api.setVehiculeStatut(change.id, change.statut),
    onSuccess: () => { toast.success(a.statusUpdated); refresh(); },
    onError: (error) => { toast.error(errorMessage(error, t)); },
  });

  function startEdit(vehicle: Vehicule | null): void {
    setEditing(vehicle);
    setForm(vehicle === null ? EMPTY : { immatriculation: vehicle.immatriculation, type: vehicle.type, numero: vehicle.numero ?? "", seats: String(vehicle.capacite), statut: vehicle.statut });
    setErrors({});
    setFormError("");
    setOpen(true);
  }
  function submit(): void {
    const numero = form.numero.trim();
    const input: VehiculeInput = {
      immatriculation: form.immatriculation.trim().toUpperCase(), type: form.type, capacite: Number(form.seats), statut: form.statut,
      ...(numero === "" ? {} : { numero }),
    };
    const next = validateVehicle(input, vehicles.data ?? [], editing?.id);
    setErrors(next);
    if (!hasErrors(next)) {save.mutate(input);}
  }

  if (vehicles.isPending) {return <LoadingBlock />;}
  if (vehicles.isError) {return <ErrorBlock message={errorMessage(vehicles.error, t)} onRetry={() => void vehicles.refetch()} />;}

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="min-w-0">
          <h1 className="text-4xl font-black text-ink">{a.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{a.intro}</p>
        </div>
        <Button onClick={() => { startEdit(null); }}><Plus aria-hidden="true" />{t.admin.add}</Button>
      </div>
      {vehicles.data.length === 0 ? (
        <EmptyBlock icon={<Bus className="size-8" />} title={a.empty} text={a.intro} />
      ) : (
        <ul className="space-y-3">
          {vehicles.data.map((vehicle) => (
            <VehicleRow
              key={vehicle.id} vehicle={vehicle} busy={status.isPending}
              onEdit={() => { startEdit(vehicle); }}
              onDelete={() => { setRemoveError(""); setRemoving(vehicle); }}
              onAssign={() => { setAssigning(vehicle); }}
              onStatus={(statut) => { status.mutate({ id: vehicle.id, statut }); }}
            />
          ))}
        </ul>
      )}
      <AdminDialog open={open} title={editing === null ? a.newTitle : a.editTitle} busy={save.isPending} formError={formError} onClose={() => { setOpen(false); }} onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label={a.plate} value={form.immatriculation} onChange={(e) => { setForm({ ...form, immatriculation: e.target.value }); }} error={errors.immatriculation === true ? a.errors.immatriculation : undefined} />
          <TextField label={a.number} hint={a.numberHint} value={form.numero} onChange={(e) => { setForm({ ...form, numero: e.target.value }); }} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <ChoiceField
            label={a.type}
            choices={TYPES.map((type) => ({ value: type, label: t.transport[type] }))}
            value={form.type}
            onChange={(e) => {
              const type = TYPES.find((x) => x === e.target.value);
              if (type !== undefined) {setForm({ ...form, type });}
            }}
          />
          <TextField label={a.seats} type="number" inputMode="numeric" min={1} max={500} value={form.seats} onChange={(e) => { setForm({ ...form, seats: e.target.value }); }} error={errors.capacite === true ? a.errors.capacite : undefined} />
        </div>
        {editing !== null && (
          <ChoiceField
            label={a.status}
            choices={STATUSES.map((statut) => ({ value: statut, label: a.statuses[statut] }))}
            value={form.statut}
            onChange={(e) => {
              const statut = STATUSES.find((x) => x === e.target.value);
              if (statut !== undefined) {setForm({ ...form, statut });}
            }}
          />
        )}
      </AdminDialog>
      <ConfirmDelete
        open={removing !== null} title={a.deleteTitle} text={`${removing?.immatriculation ?? ""} · ${a.deleteText}`} busy={remove.isPending} error={removeError}
        onCancel={() => { setRemoving(null); }} onConfirm={() => { if (removing !== null) {remove.mutate(removing.id);} }}
      />
      {assigning !== null && <VehicleAssignDialog vehicle={assigning} onClose={() => { setAssigning(null); }} />}
    </div>
  );
}
