import type { JSX, ReactNode, SubmitEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/yalla/i18n";

interface AdminDialogProps {
  open: boolean;
  title: string;
  description?: string;
  busy: boolean;
  formError: string;
  onClose: () => void;
  onSubmit: () => void;
  children: ReactNode;
}

// The create/edit form used by every admin list.
export function AdminDialog({ open, title, description, busy, formError, onClose, onSubmit, children }: AdminDialogProps): JSX.Element {
  const t = useT();
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSubmit();
  }
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) {onClose();} }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle className="text-2xl font-black text-ink">{title}</DialogTitle>
          {description !== undefined && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          {children}
          {formError !== "" && <p role="alert" className="text-sm font-bold text-destructive">{formError}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>{t.admin.cancel}</Button>
            <Button type="submit" disabled={busy}>{busy ? t.admin.saving : t.admin.save}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
