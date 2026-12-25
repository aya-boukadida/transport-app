import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, UserMinus, Users } from "lucide-react";
import { toast } from "sonner";
import { api, errorMessage } from "@/lib/api";
import type { Staff } from "@/lib/api";
import { vehiclePlates } from "@/lib/yalla/staff";
import { ConfirmDelete } from "@/components/yalla/confirm-dialog";
import { StaffFormDialog, TempPasswordDialog } from "@/components/yalla/staff-dialogs";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/yalla/bits";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/personnel")({ component: StaffPage });

function fullName(member: Staff): string { return `${member.prenom} ${member.nom}`; }

function RoleBadge({ member }: { member: Staff }) {
  const t = useT();
  return (
    <span className={cn("inline-block whitespace-nowrap rounded-full px-3 py-1 text-xs font-black", member.role === "chauffeur" ? "bg-road text-primary-foreground" : "bg-sun text-ink")}>
      {t.admin.staff.roles[member.role]}
    </span>
  );
}

function Plates({ member }: { member: Staff }) {
  const t = useT();
  const plates = vehiclePlates(member);
  if (member.role !== "chauffeur") {return <span aria-hidden="true">—</span>;}
  if (plates.length === 0) {return <span className="text-muted-foreground">{t.admin.staff.noVehicle}</span>;}
  return <bdi>{plates.join(", ")}</bdi>;
}

function Actions({ member, onEdit, onRemove, compact }: { member: Staff; onEdit: () => void; onRemove: () => void; compact: boolean }) {
  const t = useT();
  const a = t.admin.staff;
  const name = fullName(member);
  return (
    <div className={cn("flex gap-2", compact ? "flex-nowrap justify-end" : "flex-wrap")}>
      <Button variant="outline" size={compact ? "icon" : "sm"} onClick={onEdit} aria-label={`${t.admin.edit} ${name}`}>
        <Pencil aria-hidden="true" />{!compact && t.admin.edit}
      </Button>
      <Button variant="outline" size={compact ? "icon" : "sm"} onClick={onRemove} aria-label={`${a.removeRole} ${name}`}>
        <UserMinus aria-hidden="true" />{!compact && a.removeRole}
      </Button>
    </div>
  );
}

function StaffPage() {
  const t = useT();
  const a = t.admin.staff;
  const queryClient = useQueryClient();
  const staff = useQuery({ queryKey: ["admin", "personnel"], queryFn: () => api.adminStaff() });
  // undefined = closed, null = adding, a member = editing.
  const [editing, setEditing] = useState<Staff | null | undefined>(undefined);
  const [tempPassword, setTempPassword] = useState("");
  const [removing, setRemoving] = useState<Staff | null>(null);
  const [removeError, setRemoveError] = useState("");

  const remove = useMutation({
    mutationFn: (id: number) => api.removeStaffRole(id),
    onSuccess: () => { toast.success(a.removed); setRemoving(null); void queryClient.invalidateQueries({ queryKey: ["admin"] }); },
    onError: (error) => { setRemoveError(errorMessage(error, t)); },
  });
  const askRemove = (member: Staff): void => { setRemoveError(""); setRemoving(member); };

  if (staff.isPending) {return <LoadingBlock />;}
  if (staff.isError) {return <ErrorBlock message={errorMessage(staff.error, t)} onRetry={() => void staff.refetch()} />;}

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
        <div className="min-w-0">
          <h1 className="text-4xl font-black text-ink">{a.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{a.intro}</p>
        </div>
        <Button onClick={() => { setEditing(null); }}><Plus aria-hidden="true" />{a.add}</Button>
      </div>
      {staff.data.length === 0 ? (
        <EmptyBlock icon={<Users className="size-8" />} title={a.empty} text={a.emptyText} />
      ) : (
        <>
          <ul className="space-y-3 md:hidden">
            {staff.data.map((member) => (
              <li key={member.id} className="flex flex-col gap-3 rounded-3xl border-2 border-asphalt bg-card p-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-black text-ink">{fullName(member)}</p>
                    <p className="truncate text-sm text-muted-foreground"><bdi>{member.email}</bdi></p>
                  </div>
                  <RoleBadge member={member} />
                </div>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
                  <dt className="font-bold text-ink">{t.auth.phone}</dt>
                  <dd className="min-w-0 break-words text-muted-foreground">{member.telephone ? <bdi>{member.telephone}</bdi> : a.noPhone}</dd>
                  <dt className="font-bold text-ink">{a.permit}</dt>
                  <dd className="min-w-0 break-words text-muted-foreground">{member.numero_permis ? <bdi>{member.numero_permis}</bdi> : a.noPermit}</dd>
                  {member.role === "chauffeur" && (
                    <>
                      <dt className="font-bold text-ink">{a.vehicles}</dt>
                      <dd className="min-w-0 break-words text-muted-foreground"><Plates member={member} /></dd>
                    </>
                  )}
                </dl>
                <Actions member={member} compact={false} onEdit={() => { setEditing(member); }} onRemove={() => { askRemove(member); }} />
              </li>
            ))}
          </ul>
          <div className="hidden overflow-hidden rounded-3xl border-2 border-asphalt bg-card md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{a.name}</TableHead>
                  <TableHead>{a.role}</TableHead>
                  <TableHead>{t.auth.phone}</TableHead>
                  <TableHead>{a.permit}</TableHead>
                  <TableHead>{a.vehicles}</TableHead>
                  <TableHead><span className="sr-only">{t.admin.edit}</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {staff.data.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell>
                      <p className="font-black text-ink">{fullName(member)}</p>
                      <p className="text-xs text-muted-foreground"><bdi>{member.email}</bdi></p>
                    </TableCell>
                    <TableCell><RoleBadge member={member} /></TableCell>
                    <TableCell>{member.telephone ? <bdi className="whitespace-nowrap">{member.telephone}</bdi> : <span aria-label={a.noPhone}>—</span>}</TableCell>
                    <TableCell>{member.numero_permis ? <bdi className="whitespace-nowrap">{member.numero_permis}</bdi> : <span aria-label={a.noPermit}>—</span>}</TableCell>
                    <TableCell><Plates member={member} /></TableCell>
                    <TableCell><Actions member={member} compact onEdit={() => { setEditing(member); }} onRemove={() => { askRemove(member); }} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
      {editing !== undefined && (
        <StaffFormDialog key={editing?.id ?? "new"} member={editing} onClose={() => { setEditing(undefined); }} onCreated={setTempPassword} />
      )}
      {tempPassword !== "" && <TempPasswordDialog password={tempPassword} onClose={() => { setTempPassword(""); }} />}
      <ConfirmDelete
        open={removing !== null} title={a.removeTitle} text={`${removing === null ? "" : fullName(removing)} · ${a.removeText}`} busy={remove.isPending} error={removeError}
        onCancel={() => { setRemoving(null); }} onConfirm={() => { if (removing !== null) {remove.mutate(removing.id);} }}
      />
    </div>
  );
}
