import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Route as RouteIcon, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import type { Ligne, LigneInput, TransportType } from "@/lib/api";
import { hasErrors, lineFormOf, toLigneInput, validateLine } from "@/lib/yalla/admin";
import type { FieldErrors, LineForm } from "@/lib/yalla/admin";
import { ConfirmDelete } from "@/components/yalla/confirm-dialog";
import { formatNumber } from "@/lib/yalla/format";
import { AdminDialog } from "@/components/yalla/admin-dialog";
import { ChoiceField, TextField } from "@/components/yalla/fields";
import { EmptyBlock, ErrorBlock, LoadingBlock, TransportIcon } from "@/components/yalla/bits";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/yalla/i18n";

export const Route = createFileRoute("/admin/")({ component: LinesPage });

const TYPES: ReadonlyArray<TransportType> = ["train", "bus", "louage"];
const EMPTY: LineForm = { code: "", station_depart_id: 0, station_arrivee_id: 0, type: "bus", tarif: "", distance_km: "" };

function LinesPage() {
  const t = useT();
  const a = t.admin.lines;
  const queryClient = useQueryClient();
  const lines = useQuery({ queryKey: ["admin", "lignes"], queryFn: () => api.adminLignes() });
  const stations = useQuery({ queryKey: ["stations"], queryFn: () => api.stations() });
  const [editing, setEditing] = useState<Ligne | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<LineForm>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors<"code" | "stations" | "tarif" | "distance">>({});
  const [formError, setFormError] = useState("");
  const [removing, setRemoving] = useState<Ligne | null>(null);
  const [removeError, setRemoveError] = useState("");

  const save = useMutation({
    mutationFn: (input: LigneInput) => (editing === null ? api.createLigne(input) : api.updateLigne(editing.id, input)),
    onSuccess: () => {
      toast.success(t.admin.saved);
      setOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      void queryClient.invalidateQueries({ queryKey: ["horaires"] });
    },
    onError: (error) => { setFormError(errorMessage(error, t)); },
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteLigne(id),
    onSuccess: () => {
      toast.success(t.admin.deleted);
      setRemoving(null);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      void queryClient.invalidateQueries({ queryKey: ["horaires"] });
    },
    onError: (error) => { setRemoveError(errorMessage(error, t, "lineDelete")); },
  });

  function startEdit(line: Ligne | null): void {
    setEditing(line);
    const first = stations.data?.[0]?.id ?? 0;
    const second = stations.data?.[1]?.id ?? 0;
    setForm(line === null ? { ...EMPTY, station_depart_id: first, station_arrivee_id: second } : lineFormOf(line));
    setErrors({});
    setFormError("");
    setOpen(true);
  }
  function submit(): void {
    const next = validateLine(form, lines.data ?? [], editing?.id);
    setErrors(next);
    if (!hasErrors(next)) {save.mutate(toLigneInput(form));}
  }

  if (lines.isPending || stations.isPending) {return <LoadingBlock />;}
  if (lines.isError) {return <ErrorBlock message={errorMessage(lines.error, t)} onRetry={() => void lines.refetch()} />;}
  if (stations.isError) {return <ErrorBlock message={errorMessage(stations.error, t)} onRetry={() => void stations.refetch()} />;}
  const stationName = (id: number): string => stations.data.find((s) => s.id === id)?.nom ?? "?";
  const stationChoices = stations.data.map((s) => ({ value: String(s.id), label: s.nom }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="min-w-0">
          <h1 className="text-4xl font-black text-ink">{a.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{a.intro}</p>
        </div>
        <Button onClick={() => { startEdit(null); }}><Plus aria-hidden="true" />{t.admin.add}</Button>
      </div>
      {lines.data.length === 0 ? (
        <EmptyBlock icon={<RouteIcon className="size-8" />} title={a.empty} text={a.intro} />
      ) : (
        <ul className="space-y-3">
          {lines.data.map((line) => (
            <li key={line.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-3xl border-2 border-asphalt bg-card p-4">
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-black text-ink"><TransportIcon type={line.type} className="size-5 shrink-0 text-road" /><span className="truncate">{line.code}</span></p>
                <p className="text-sm text-muted-foreground">
                  {line.depart ?? stationName(line.station_depart_id)} → {line.arrivee ?? stationName(line.station_arrivee_id)} · {t.passenger.price(line.tarif)}
                  {line.distance_km !== undefined && line.distance_km !== null && ` · ${a.distanceKm(formatNumber(Number(line.distance_km)))}`}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button variant="outline" size="sm" onClick={() => { startEdit(line); }} aria-label={`${t.admin.edit} ${line.code}`}>
                  <Pencil aria-hidden="true" /><span className="sr-only sm:not-sr-only">{t.admin.edit}</span>
                </Button>
                <Button variant="outline" size="sm" onClick={() => { setRemoveError(""); setRemoving(line); }} aria-label={`${t.admin.delete} ${line.code}`}>
                  <Trash2 aria-hidden="true" /><span className="sr-only sm:not-sr-only">{t.admin.delete}</span>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <AdminDialog open={open} title={editing === null ? a.newTitle : a.editTitle} busy={save.isPending} formError={formError} onClose={() => { setOpen(false); }} onSubmit={submit}>
        <TextField label={a.code} hint={a.codeHint} value={form.code} onChange={(e) => { setForm({ ...form, code: e.target.value }); }} error={errors.code === true ? a.errors.code : undefined} />
        <div className="grid gap-4 sm:grid-cols-2">
          <ChoiceField label={a.from} choices={stationChoices} value={String(form.station_depart_id)} onChange={(e) => { setForm({ ...form, station_depart_id: Number(e.target.value) }); }} error={errors.stations === true ? a.errors.stations : undefined} />
          <ChoiceField label={a.to} choices={stationChoices} value={String(form.station_arrivee_id)} onChange={(e) => { setForm({ ...form, station_arrivee_id: Number(e.target.value) }); }} />
        </div>
        <ChoiceField
          label={a.type}
          choices={TYPES.map((type) => ({ value: type, label: t.transport[type] }))}
          value={form.type}
          onChange={(e) => {
            const type = TYPES.find((x) => x === e.target.value);
            if (type !== undefined) {setForm({ ...form, type });}
          }}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label={a.fare} hint={a.fareHint} inputMode="decimal" value={form.tarif} onChange={(e) => { setForm({ ...form, tarif: e.target.value.trim() }); }} error={errors.tarif === true ? a.errors.tarif : undefined} />
          <TextField label={a.distance} hint={a.distanceHint} inputMode="decimal" value={form.distance_km} onChange={(e) => { setForm({ ...form, distance_km: e.target.value.trim() }); }} error={errors.distance === true ? a.errors.distance : undefined} />
        </div>
      </AdminDialog>
      <ConfirmDelete
        open={removing !== null} title={a.deleteTitle} text={`${removing?.code ?? ""} · ${a.deleteText}`} busy={remove.isPending} error={removeError}
        onCancel={() => { setRemoving(null); }} onConfirm={() => { if (removing !== null) {remove.mutate(removing.id);} }}
      />
    </div>
  );
}
