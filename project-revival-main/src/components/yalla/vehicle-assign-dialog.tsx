import { useState } from "react";
import type { JSX } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError, USE_MOCK, api, errorMessage } from "@/lib/api";
import type { Vehicule } from "@/lib/api";
import { AdminDialog } from "@/components/yalla/admin-dialog";
import { TextField } from "@/components/yalla/fields";
import { useT } from "@/lib/yalla/i18n";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

// Mounted only while a vehicle is picked, so the email field starts empty each time.
export function VehicleAssignDialog({ vehicle, onClose }: { vehicle: Vehicule; onClose: () => void }): JSX.Element {
  const t = useT();
  const a = t.admin.vehicles;
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [formError, setFormError] = useState("");

  const assign = useMutation({
    mutationFn: (value: string) => api.assignDriver(vehicle.id, value),
    onSuccess: () => {
      toast.success(a.assigned);
      void queryClient.invalidateQueries({ queryKey: ["admin"] });
      onClose();
    },
    onError: (error) => {
      const status = error instanceof ApiError ? error.status : 500;
      if (status === 400) {setFieldError(a.errors.assignEmail);}
      else if (status === 404) {setFormError(a.errors.assignNotFound);}
      else {setFormError(errorMessage(error, t));}
    },
  });

  function submit(): void {
    const value = email.trim();
    setFormError("");
    setFieldError(EMAIL_RE.test(value) ? "" : a.errors.assignEmail);
    if (EMAIL_RE.test(value)) {assign.mutate(value);}
  }

  return (
    <AdminDialog open title={a.assignTitle} description={`${vehicle.immatriculation} · ${a.assignText}`} busy={assign.isPending} formError={formError} onClose={onClose} onSubmit={submit}>
      <TextField
        label={a.assignEmail} type="email" dir="ltr" autoComplete="off" value={email}
        onChange={(e) => { setEmail(e.target.value); }}
        error={fieldError === "" ? undefined : fieldError}
        hint={USE_MOCK ? a.assignDemoHint : undefined}
      />
    </AdminDialog>
  );
}
