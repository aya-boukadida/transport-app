import type { JSX } from "react";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/yalla/i18n";

interface ConfirmDeleteProps {
  open: boolean;
  title: string;
  text: string;
  busy: boolean;
  /** Shown inside the dialog, which stays open so the admin can read why the delete was refused. */
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}

// Asks before deleting something from an admin list.
export function ConfirmDelete({ open, title, text, busy, error, onCancel, onConfirm }: ConfirmDeleteProps): JSX.Element {
  const t = useT();
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next) {onCancel();} }}>
      <AlertDialogContent className="rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-2xl font-black text-ink">{title}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        {error !== "" && <p role="alert" className="text-sm font-bold text-destructive">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel>{t.admin.cancel}</AlertDialogCancel>
          <Button variant="destructive" disabled={busy} onClick={onConfirm}>{busy ? t.admin.deleting : t.admin.delete}</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
