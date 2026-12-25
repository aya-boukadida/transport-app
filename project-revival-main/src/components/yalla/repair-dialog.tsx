import type { JSX } from "react";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/yalla/i18n";

// Asks before a mechanic sets a vehicle back to active; stays open to show why it failed.
export function RepairDialog({ open, plate, busy, error, onCancel, onConfirm }: {
  open: boolean; plate: string; busy: boolean; error: string; onCancel: () => void; onConfirm: () => void;
}): JSX.Element {
  const t = useT();
  const m = t.mechanic;
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next) {onCancel();} }}>
      <AlertDialogContent className="rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-2xl font-black text-ink">{m.confirmTitle}</AlertDialogTitle>
          <AlertDialogDescription><bdi className="font-bold text-ink">{plate}</bdi> · {m.confirmText}</AlertDialogDescription>
        </AlertDialogHeader>
        {error !== "" && <p role="alert" className="text-sm font-bold text-destructive">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel>{t.admin.cancel}</AlertDialogCancel>
          <Button disabled={busy} onClick={onConfirm}>{busy ? m.repairing : m.repair}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
