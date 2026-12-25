// Pure rules for /admin/personnel: what the staff form must hold and what is sent to POST/PUT /admin/personnel.
import type { Staff, StaffInput, StaffRole, StaffUpdate } from "../api-schemas";
import type { FieldErrors } from "./admin";

export interface StaffForm { nom: string; prenom: string; email: string; telephone: string; role: StaffRole; numero_permis: string; mot_de_passe: string }
export type StaffErrors = FieldErrors<"nom" | "prenom" | "email" | "permis" | "password">;

export const STAFF_ROLES: ReadonlyArray<StaffRole> = ["chauffeur", "mecanicien"];
export const MIN_PASSWORD = 8;
export const EMPTY_STAFF: StaffForm = { nom: "", prenom: "", email: "", telephone: "", role: "chauffeur", numero_permis: "", mot_de_passe: "" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;

// The permit is required for drivers only; email and password are only sent when creating.
export function validateStaff(form: StaffForm, mode: "create" | "edit"): StaffErrors {
  const errors: StaffErrors = {};
  if (form.nom.trim() === "") {errors.nom = true;}
  if (form.prenom.trim() === "") {errors.prenom = true;}
  if (form.role === "chauffeur" && form.numero_permis.trim() === "") {errors.permis = true;}
  if (mode === "create") {
    if (!EMAIL_RE.test(form.email.trim())) {errors.email = true;}
    if (form.mot_de_passe !== "" && form.mot_de_passe.length < MIN_PASSWORD) {errors.password = true;}
  }
  return errors;
}

function shared(form: StaffForm): { nom: string; prenom: string; role: StaffRole; telephone?: string; numero_permis?: string } {
  const telephone = form.telephone.trim();
  const permis = form.numero_permis.trim();
  return {
    nom: form.nom.trim(), prenom: form.prenom.trim(), role: form.role,
    ...(telephone === "" ? {} : { telephone }),
    ...(form.role === "chauffeur" && permis !== "" ? { numero_permis: permis } : {}),
  };
}
// An empty password is left out, so the server generates one.
export function toStaffInput(form: StaffForm): StaffInput {
  return { ...shared(form), email: form.email.trim(), ...(form.mot_de_passe === "" ? {} : { mot_de_passe: form.mot_de_passe }) };
}
export function toStaffUpdate(form: StaffForm): StaffUpdate {
  return shared(form);
}
export function staffFormOf(member: Staff): StaffForm {
  return { nom: member.nom, prenom: member.prenom, email: member.email, telephone: member.telephone ?? "", role: member.role, numero_permis: member.numero_permis ?? "", mot_de_passe: "" };
}

// Switching a driver to mechanic clears the permit and unassigns the vehicle.
export function losesVehicle(before: StaffRole, after: StaffRole): boolean {
  return before === "chauffeur" && after === "mecanicien";
}

// The server may list a driver's vehicles as plates or as vehicle objects.
export function vehiclePlates(member: Staff): Array<string> {
  const v = member.vehicules;
  if (!v) {return [];}
  if (typeof v === "string") {
    return v.split(",").map((plate) => plate.trim()).filter(Boolean);
  }
  return v.map((item) => (typeof item === "string" ? item : item.immatriculation));
}

// Drivers first, then mechanics; by last name then first name inside a role.
export function sortStaff(list: ReadonlyArray<Staff>): Array<Staff> {
  return list.toSorted((a, b) => a.role.localeCompare(b.role) || a.nom.localeCompare(b.nom) || a.prenom.localeCompare(b.prenom));
}
