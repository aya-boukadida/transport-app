import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarX, Pencil, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage, horaireStatutSchema } from "@/lib/api";
import type { AdminHoraireInput, Horaire, HoraireStatut, HoraireUpdate } from "@/lib/api";
import { eligibleVehicles, hasErrors, validateSchedule, validateScheduleTimes } from "@/lib/yalla/admin";
import type { FieldErrors } from "@/lib/yalla/admin";
import { AdminDialog } from "@/components/yalla/admin-dialog";
import { ConfirmDelete } from "@/components/yalla/confirm-dialog";
import { SchedulePassengersDialog } from "@/components/yalla/schedule-passengers-dialog";
import { ChoiceField, TextField } from "@/components/yalla/fields";
import { EmptyBlock, ErrorBlock, LoadingBlock, TransportIcon, TripRoute } from "@/components/yalla/bits";
import { Button } from "@/components/ui/button";
import { formatTime, toTunisInput, tunisDayKey, tunisIso } from "@/lib/yalla/format";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/schedules")({ component: SchedulesPage });

const STATUSES: ReadonlyArray<HoraireStatut> = ["planifie", "en_cours", "termine", "annule"];
const STATUS_TONE: Record<HoraireStatut, string> = {
  planifie: "bg-yalla-tint text-ink",
  en_cours: "bg-valid text-card",
  termine: "bg-asphalt text-ink",
  annule: "bg-destructive text-destructive-foreground",
};
// The server's status, when it is one the contract names.
function statusOf(trip: Horaire): HoraireStatut | null {
  const parsed = horaireStatutSchema.safeParse(trip.statut);
  return parsed.success ? parsed.data : null;
}

interface ScheduleForm { ligne_id: number; vehicule_id: number; depart: string; arrivee: string; statut: HoraireStatut }
type ScheduleSave = { kind: "create"; input: AdminHoraireInput } | { kind: "update"; id: number; change: HoraireUpdate };

function TripRow({ trip, plate, onPassengers, onEdit, onDelete }: { trip: Horaire; plate: string; onPassengers: () => void; onEdit: () => void; onDelete: () => void }) {
  const t = useT();
  const a = t.admin.schedules;
  const status = statusOf(trip);
  const label = `${trip.ligne} ${formatTime(trip.date_depart)}`;
  return (
    <li className={cn("flex flex-col gap-3 rounded-3xl border-2 bg-card p-4", status === "annule" ? "border-dashed border-asphalt" : "border-asphalt")}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <p className="text-2xl font-black text-ink">{formatTime(trip.date_depart)} <span className="text-base font-bold text-muted-foreground">→ {formatTime(trip.date_arrivee)}</span></p>
          <TripRoute from={trip.depart} to={trip.arrivee} className="font-bold text-ink" />
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
            <TransportIcon type={trip.type} className="size-4" /> {trip.ligne} · <bdi>{plate}</bdi> · {a.seatsLeft(trip.places_libres)}
          </p>
        </div>
        <span className={cn("shrink-0 rounded-full px-3 py-1 text-xs font-black", status === null ? "bg-asphalt text-ink" : STATUS_TONE[status])}>{status === null ? trip.statut : a.statuses[status]}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={onPassengers} aria-label={`${a.passengers} ${label}`}><Users aria-hidden="true" />{a.passengers}</Button>
        <Button variant="outline" size="sm" onClick={onEdit} aria-label={`${t.admin.edit} ${label}`}><Pencil aria-hidden="true" />{t.admin.edit}</Button>
        <Button variant="outline" size="sm" onClick={onDelete} aria-label={`${t.admin.delete} ${label}`}><Trash2 aria-hidden="true" />{t.admin.delete}</Button>
      </div>
    </li>
  );
}

function SchedulesPage() {
  const t = useT();
  const a = t.admin.schedules;
  const queryClient = useQueryClient();
  const trips = useQuery({ queryKey: ["admin", "horaires"], queryFn: () => api.adminHoraires() });
  const lines = useQuery({ queryKey: ["admin", "lignes"], queryFn: () => api.adminLignes() });
  const vehicles = useQuery({ queryKey: ["admin", "vehicules"], queryFn: () => api.adminVehicules() });
  const [now] = useState(() => Date.now());
  const [day, setDay] = useState(() => tunisDayKey(now));
  const [lineFilter, setLineFilter] = useState("all");
  const [editing, setEditing] = useState<Horaire | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ScheduleForm>({ ligne_id: 0, vehicule_id: 0, depart: "", arrivee: "", statut: "planifie" });
  const [errors, setErrors] = useState<FieldErrors<"ligne" | "vehicule" | "depart" | "arrivee">>({});
  const [formError, setFormError] = useState("");
  const [removing, setRemoving] = useState<Horaire | null>(null);
  const [removeError, setRemoveError] = useState("");
  const [viewing, setViewing] = useState<Horaire | null>(null);
  const refresh = (): void => {
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
    void queryClient.invalidateQueries({ queryKey: ["horaires"] });
  };

  const save = useMutation({
    mutationFn: (action: ScheduleSave) => (action.kind === "create" ? api.createHoraire(action.input) : api.updateHoraire(action.id, action.change)),
    onSuccess: () => {
      toast.success(t.admin.saved);
      setOpen(false);
      // The form holds Tunisia time, so its date is the day to show.
      setDay(form.depart.slice(0, 10));
      refresh();
    },
    onError: (error) => { setFormError(errorMessage(error, t, "scheduleSave")); },
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteHoraire(id),
    onSuccess: () => { toast.success(t.admin.deleted); setRemoving(null); refresh(); },
    onError: (error) => { setRemoveError(errorMessage(error, t, "scheduleDelete")); },
  });

  if (trips.isPending || lines.isPending || vehicles.isPending) {return <LoadingBlock />;}
  if (trips.isError || lines.isError || vehicles.isError) {
    return <ErrorBlock message={errorMessage(trips.error ?? lines.error ?? vehicles.error, t)} onRetry={() => { void trips.refetch(); void lines.refetch(); void vehicles.refetch(); }} />;
  }
  const lineList = lines.data;
  const vehicleList = vehicles.data;

  function startEdit(trip: Horaire | null): void {
    setEditing(trip);
    if (trip === null) {
      const line = lineList[0];
      setForm({ ligne_id: line?.id ?? 0, vehicule_id: eligibleVehicles(line, vehicleList)[0]?.id ?? 0, depart: "", arrivee: "", statut: "planifie" });
    } else {
      setForm({ ligne_id: trip.ligne_id, vehicule_id: trip.vehicule_id, depart: toTunisInput(trip.date_depart), arrivee: toTunisInput(trip.date_arrivee), statut: statusOf(trip) ?? "planifie" });
    }
    setErrors({});
    setFormError("");
    setOpen(true);
  }
  function changeLine(ligneId: number): void {
    const allowed = eligibleVehicles(lineList.find((l) => l.id === ligneId), vehicleList);
    const keep = allowed.some((v) => v.id === form.vehicule_id);
    setForm({ ...form, ligne_id: ligneId, vehicule_id: keep ? form.vehicule_id : allowed[0]?.id ?? 0 });
  }
  function submit(): void {
    const date_depart = tunisIso(form.depart);
    const date_arrivee = tunisIso(form.arrivee);
    if (editing === null) {
      const input: AdminHoraireInput = { ligne_id: form.ligne_id, vehicule_id: form.vehicule_id, date_depart, date_arrivee };
      const next = validateSchedule(input, lineList, vehicleList);
      setErrors(next);
      if (!hasErrors(next)) {save.mutate({ kind: "create", input });}
      return;
    }
    const next = validateScheduleTimes(date_depart, date_arrivee);
    setErrors(next);
    if (hasErrors(next)) {return;}
    // Only what the admin changed is sent.
    const change: HoraireUpdate = {
      ...(form.depart === toTunisInput(editing.date_depart) ? {} : { date_depart }),
      ...(form.arrivee === toTunisInput(editing.date_arrivee) ? {} : { date_arrivee }),
      ...(form.statut === statusOf(editing) ? {} : { statut: form.statut }),
    };
    if (Object.keys(change).length === 0) {setOpen(false);} else {save.mutate({ kind: "update", id: editing.id, change });}
  }

  const shown = trips.data
    .filter((trip) => tunisDayKey(trip.date_depart) === day && (lineFilter === "all" || String(trip.ligne_id) === lineFilter))
    .toSorted((x, y) => x.date_depart.localeCompare(y.date_depart));
  const plate = (id: number): string => vehicleList.find((v) => v.id === id)?.immatriculation ?? "?";
  const allowed = eligibleVehicles(lineList.find((l) => l.id === form.ligne_id), vehicleList);
  const vehicleChoices = allowed.length === 0
    ? [{ value: "0", label: a.noVehicle }]
    : allowed.map((v) => ({ value: String(v.id), label: `${v.immatriculation} · ${t.admin.vehicles.seatsCount(v.capacite)}` }));
  const minInput = editing === null ? toTunisInput(new Date(now).toISOString()) : undefined;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="min-w-0">
          <h1 className="text-4xl font-black text-ink">{a.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{a.intro}</p>
        </div>
        <Button onClick={() => { startEdit(null); }}><Plus aria-hidden="true" />{t.admin.add}</Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={a.day} type="date" value={day} onChange={(e) => { setDay(e.target.value); }} />
        <ChoiceField
          label={a.line}
          choices={[{ value: "all", label: a.allLines }, ...lineList.map((l) => ({ value: String(l.id), label: l.code }))]}
          value={lineFilter}
          onChange={(e) => { setLineFilter(e.target.value); }}
        />
      </div>
      {shown.length === 0 ? (
        <EmptyBlock icon={<CalendarX className="size-8" />} title={a.empty} text={a.intro} />
      ) : (
        <ul className="space-y-3">
          {shown.map((trip) => (
            <TripRow
              key={trip.id} trip={trip} plate={plate(trip.vehicule_id)}
              onPassengers={() => { setViewing(trip); }}
              onEdit={() => { startEdit(trip); }}
              onDelete={() => { setRemoveError(""); setRemoving(trip); }}
            />
          ))}
        </ul>
      )}
      <AdminDialog open={open} title={editing === null ? a.newTitle : a.editTitle} description={editing === null ? a.vehicleRule : a.editRule} busy={save.isPending} formError={formError} onClose={() => { setOpen(false); }} onSubmit={submit}>
        {editing === null ? (
          <>
            <ChoiceField label={a.line} choices={lineList.map((l) => ({ value: String(l.id), label: `${l.code} · ${t.transport[l.type]}` }))} value={String(form.ligne_id)} onChange={(e) => { changeLine(Number(e.target.value)); }} error={errors.ligne === true ? a.errors.ligne : undefined} />
            <ChoiceField label={a.vehicle} choices={vehicleChoices} value={String(form.vehicule_id)} onChange={(e) => { setForm({ ...form, vehicule_id: Number(e.target.value) }); }} error={errors.vehicule === true ? a.errors.vehicule : undefined} />
          </>
        ) : (
          <p className="rounded-2xl bg-yalla-tint px-4 py-3 text-sm font-bold text-ink">{editing.ligne} · <bdi>{plate(editing.vehicule_id)}</bdi></p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label={a.departure} type="datetime-local" min={minInput} value={form.depart} onChange={(e) => { setForm({ ...form, depart: e.target.value }); }} error={errors.depart === true ? a.errors.depart : undefined} />
          <TextField label={a.arrival} type="datetime-local" min={form.depart === "" ? minInput : form.depart} value={form.arrivee} onChange={(e) => { setForm({ ...form, arrivee: e.target.value }); }} error={errors.arrivee === true ? a.errors.arrivee : undefined} />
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
        open={removing !== null} title={a.deleteTitle}
        text={removing === null ? "" : `${removing.ligne} · ${formatTime(removing.date_depart)} · ${a.deleteText}`}
        busy={remove.isPending} error={removeError}
        onCancel={() => { setRemoving(null); }} onConfirm={() => { if (removing !== null) {remove.mutate(removing.id);} }}
      />
      {viewing !== null && <SchedulePassengersDialog trip={viewing} onClose={() => { setViewing(null); }} />}
    </div>
  );
}
