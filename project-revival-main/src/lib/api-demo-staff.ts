// Demo-mode staff, in the shapes of GET/POST/PUT/DELETE /admin/personnel. No network calls here.
import { ApiError } from "./api-error";
import type { Staff, StaffCreated, StaffInput, StaffRole, StaffUpdate, Vehicule } from "./api-schemas";
import { MIN_PASSWORD, sortStaff } from "./yalla/staff";

export interface StaffDeps {
  /** The demo vehicle list itself: losing the driver role unassigns its vehicles. */
  vehicles: () => Array<Vehicule>;
  /** Emails of demo accounts that are not staff. */
  otherEmails: ReadonlyArray<string>;
  /** Throws when nobody is signed in. */
  guard: () => void;
  wait: (ms: number) => Promise<void>;
  password?: () => string;
}

interface Member { id: number; nom: string; prenom: string; email: string; telephone: string | null; role: StaffRole; numero_permis: string | null }
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const LETTERS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function randomPassword(): string {
  let out = "";
  for (let i = 0; i < 10; i++) {out += LETTERS.charAt(Math.floor(Math.random() * LETTERS.length));}
  return out;
}

export function createStaffMock(deps: StaffDeps) {
  // Member 2 is the demo driver, who drives demo vehicle 3.
  const members: Array<Member> = [
    { id: 2, nom: "Trabelsi", prenom: "Karim", email: "driver@example.com", telephone: "+216 22 345 678", role: "chauffeur", numero_permis: "TN-458712" },
    { id: 3, nom: "Gharbi", prenom: "Mouna", email: "mouna.driver@example.com", telephone: null, role: "chauffeur", numero_permis: "TN-771204" },
    { id: 4, nom: "Jaziri", prenom: "Hedi", email: "mechanic@example.com", telephone: "+216 98 111 222", role: "mecanicien", numero_permis: null },
  ];
  const withVehicles = (m: Member): Staff => ({
    ...m,
    vehicules: m.role === "chauffeur" ? deps.vehicles().filter((v) => v.chauffeur_id === m.id).map((v) => ({ id: v.id, immatriculation: v.immatriculation })) : [],
  });
  function unassign(id: number): void {
    const list = deps.vehicles();
    for (const [index, v] of list.entries()) {
      if (v.chauffeur_id === id) {list[index] = { ...v, chauffeur_id: null };}
    }
  }
  function find(id: number): { index: number; current: Member } {
    const index = members.findIndex((m) => m.id === id);
    const current = members[index];
    if (current === undefined) {throw new ApiError(404);}
    return { index, current };
  }

  return {
    async list(): Promise<Array<Staff>> {
      await deps.wait(300);
      deps.guard();
      return sortStaff(members.map((m) => withVehicles(m)));
    },
    // 400 on missing data (permit required for drivers, password of 8+), 409 when the email has an account.
    async create(input: StaffInput): Promise<StaffCreated> {
      await deps.wait(400);
      deps.guard();
      const email = input.email.trim().toLowerCase();
      const permis = input.numero_permis?.trim() ?? "";
      if (input.nom.trim() === "" || input.prenom.trim() === "" || !EMAIL_RE.test(email)) {throw new ApiError(400);}
      if (input.role === "chauffeur" && permis === "") {throw new ApiError(400);}
      if (input.mot_de_passe !== undefined && input.mot_de_passe.length < MIN_PASSWORD) {throw new ApiError(400);}
      if (deps.otherEmails.includes(email) || members.some((m) => m.email.toLowerCase() === email)) {throw new ApiError(409);}
      const member: Member = {
        id: members.reduce((max, m) => Math.max(max, m.id), 100) + 1,
        nom: input.nom.trim(), prenom: input.prenom.trim(), email, telephone: input.telephone ?? null, role: input.role,
        numero_permis: input.role === "chauffeur" ? permis : null,
      };
      members.push(member);
      return { ...withVehicles(member), mot_de_passe_temporaire: input.mot_de_passe === undefined ? (deps.password ?? randomPassword)() : null };
    },
    // Driver -> mechanic clears the permit and unassigns the vehicles.
    async update(id: number, change: StaffUpdate): Promise<void> {
      await deps.wait(400);
      deps.guard();
      const { index, current } = find(id);
      const role = change.role ?? current.role;
      const permis = role === "chauffeur" ? (change.numero_permis?.trim() ?? current.numero_permis ?? "") : "";
      if (role === "chauffeur" && permis === "") {throw new ApiError(400);}
      if (role === "mecanicien") {unassign(id);}
      members[index] = {
        ...current, role, nom: change.nom ?? current.nom, prenom: change.prenom ?? current.prenom,
        telephone: change.telephone ?? current.telephone, numero_permis: role === "chauffeur" ? permis : null,
      };
    },
    // Removes the role only: the account stays, as a passenger, so it leaves this list.
    async remove(id: number): Promise<void> {
      await deps.wait(400);
      deps.guard();
      const { index } = find(id);
      unassign(id);
      members.splice(index, 1);
    },
  };
}
