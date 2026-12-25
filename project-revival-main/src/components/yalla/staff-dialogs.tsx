import { useState } from "react";
import type { JSX } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import type { Staff } from "@/lib/api";
import { hasErrors } from "@/lib/yalla/admin";
import { EMPTY_STAFF, STAFF_ROLES, losesVehicle, staffFormOf, toStaffInput, toStaffUpdate, validateStaff } from "@/lib/yalla/staff";
import type { StaffErrors, StaffForm } from "@/lib/yalla/staff";
import { AdminDialog } from "@/components/yalla/admin-dialog";
import { ChoiceField, TextField } from "@/components/yalla/fields";
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/yalla/i18n";

// Mounted only while open, so the form starts fresh each time. `member` null = create.
export function StaffFormDialog({ member, onClose, onCreated }: {
  member: Staff | null;
  onClose: () => void;
  /** Called with the temporary password when the server generated one. */
  onCreated: (password: string) => void;
}): JSX.Element {
  const t = useT();
  const a = t.admin.staff;
  const queryClient = useQueryClient();
  const creating = member === null;
  const [form, setForm] = useState<StaffForm>(member === null ? EMPTY_STAFF : staffFormOf(member));
  const [errors, setErrors] = useState<StaffErrors>({});
  const [formError, setFormError] = useState("");
  const refresh = (): void => { void queryClient.invalidateQueries({ queryKey: ["admin"] }); };

  const create = useMutation({
    mutationFn: (value: StaffForm) => api.createStaff(toStaffInput(value)),
    onSuccess: (created) => {
      toast.success(a.created);
      refresh();
      onClose();
      const password = created.mot_de_passe_temporaire;
      if (typeof password === "string" && password !== "") {onCreated(password);}
    },
    onError: (error) => { setFormError(errorMessage(error, t, "staffEmail")); },
  });
  const update = useMutation({
    mutationFn: (change: { id: number; value: StaffForm }) => api.updateStaff(change.id, toStaffUpdate(change.value)),
    onSuccess: () => { toast.success(t.admin.saved); refresh(); onClose(); },
    onError: (error) => { setFormError(errorMessage(error, t)); },
  });

  function submit(): void {
    setFormError("");
    const next = validateStaff(form, creating ? "create" : "edit");
    setErrors(next);
    if (hasErrors(next)) {return;}
    if (member === null) {create.mutate(form);}
    else {update.mutate({ id: member.id, value: form });}
  }

  const isDriver = form.role === "chauffeur";
  return (
    <AdminDialog open title={creating ? a.newTitle : a.editTitle} busy={create.isPending || update.isPending} formError={formError} onClose={onClose} onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={t.auth.firstName} autoComplete="off" value={form.prenom} onChange={(e) => { setForm({ ...form, prenom: e.target.value }); }} error={errors.prenom === true ? a.errors.prenom : undefined} />
        <TextField label={t.auth.lastName} autoComplete="off" value={form.nom} onChange={(e) => { setForm({ ...form, nom: e.target.value }); }} error={errors.nom === true ? a.errors.nom : undefined} />
      </div>
      {creating && (
        <TextField label={t.auth.email} type="email" dir="ltr" autoComplete="off" value={form.email} onChange={(e) => { setForm({ ...form, email: e.target.value }); }} error={errors.email === true ? a.errors.email : undefined} />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label={`${t.auth.phone} (${t.auth.optional})`} type="tel" dir="ltr" autoComplete="off" value={form.telephone} onChange={(e) => { setForm({ ...form, telephone: e.target.value }); }} />
        <ChoiceField
          label={a.role}
          choices={STAFF_ROLES.map((role) => ({ value: role, label: a.roles[role] }))}
          value={form.role}
          onChange={(e) => {
            const role = STAFF_ROLES.find((x) => x === e.target.value);
            if (role !== undefined) {setForm({ ...form, role });}
          }}
        />
      </div>
      {isDriver && (
        <TextField label={a.permit} dir="ltr" autoComplete="off" hint={a.permitHint} value={form.numero_permis} onChange={(e) => { setForm({ ...form, numero_permis: e.target.value }); }} error={errors.permis === true ? a.errors.permis : undefined} />
      )}
      {member !== null && losesVehicle(member.role, form.role) && (
        <p role="status" className="flex items-start gap-2 rounded-2xl bg-yalla-tint px-4 py-3 text-sm font-bold text-ink">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {a.roleChangeWarning}
        </p>
      )}
      {creating && (
        <TextField label={`${t.auth.password} (${t.auth.optional})`} type="password" dir="ltr" autoComplete="new-password" hint={a.passwordHint} value={form.mot_de_passe} onChange={(e) => { setForm({ ...form, mot_de_passe: e.target.value }); }} error={errors.password === true ? a.errors.password : undefined} />
      )}
    </AdminDialog>
  );
}

// Shows the generated password once. It lives only in the caller's state and is dropped on close.
export function TempPasswordDialog({ password, onClose }: { password: string; onClose: () => void }): JSX.Element {
  const t = useT();
  const a = t.admin.staff;
  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(password);
      toast.success(a.tempCopied);
    } catch {
      toast.error(a.tempCopyFailed);
    }
  }
  return (
    <AlertDialog open onOpenChange={(next) => { if (!next) {onClose();} }}>
      <AlertDialogContent className="rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-2xl font-black text-ink">{a.tempTitle}</AlertDialogTitle>
          <AlertDialogDescription>{a.tempText}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border-2 border-asphalt bg-card p-3">
          <code dir="ltr" data-testid="temp-password" className="min-w-0 select-all break-all text-xl font-black text-ink">{password}</code>
          <Button type="button" variant="outline" size="sm" onClick={() => void copy()}><Copy aria-hidden="true" />{a.tempCopy}</Button>
        </div>
        <p role="alert" className="flex items-start gap-2 rounded-2xl bg-yalla-tint px-4 py-3 text-sm font-bold text-ink">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {a.tempWarning}
        </p>
        <AlertDialogFooter>
          <Button type="button" onClick={onClose}>{a.tempDone}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
