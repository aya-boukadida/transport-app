// Shapes of the API contract (yalla-api-contract.md), shared by api.ts and the session helpers.
import { z } from "zod";

export const roleSchema = z.enum(["passager", "chauffeur", "mecanicien", "administrateur"]);
export const transportSchema = z.enum(["train", "bus", "louage"]);
export const statutSchema = z.enum(["confirmee", "annulee"]);
export const stationSchema = z.object({ id: z.number(), nom: z.string(), ville: z.string() });
export const horaireSchema = z.object({
  id: z.number(), ligne_id: z.number(), vehicule_id: z.number(),
  date_depart: z.string(), date_arrivee: z.string(), places_libres: z.number(), statut: z.string(),
  ligne: z.string(), type: transportSchema, tarif: z.string(), depart: z.string(), arrivee: z.string(),
});
// Tolerant: telephone is optional and extra fields from the server are kept.
export const horaireStatutSchema = z.enum(["planifie", "en_cours", "termine", "annule"]);
export const userSchema = z.looseObject({ id: z.number(), nom: z.string(), prenom: z.string(), email: z.string(), telephone: z.string().nullish(), role: roleSchema });
export const profileSchema = userSchema.omit({ role: true });
export const loginSchema = z.object({ token: z.string(), role: roleSchema });
export const reservationCreatedSchema = z.object({ id: z.number(), utilisateur_id: z.number(), horaire_id: z.number(), numero_place: z.number(), date_reservation: z.string(), statut: statutSchema });
export const paiementSchema = z.object({ id: z.number(), reservation_id: z.number(), montant: z.coerce.string(), methode: z.string(), statut: z.string(), date_paiement: z.string() });
export const billetSchema = z.object({ reservation_id: z.number(), code_qr: z.string(), utilise: z.boolean(), image: z.string() });
export const reservationItemSchema = z.object({
  id: z.number(), horaire_id: z.number(), numero_place: z.number(), statut: statutSchema, date_reservation: z.string(),
  date_depart: z.string(), date_arrivee: z.string(), ligne: z.string(), tarif: z.string(), depart: z.string(), arrivee: z.string(),
});
export const scanSchema = z.object({ valide: z.boolean(), passager: z.string(), horaire_id: z.number(), numero_place: z.number(), date_scan: z.string() });
export const passagerSchema = z.object({ reservation_id: z.number(), numero_place: z.number(), nom: z.string(), prenom: z.string(), telephone: z.string(), embarque: z.boolean() });
// reservations_confirmees is null when the list comes from GET /horaires, which has no booking count.
export const driverHoraireSchema = horaireSchema.extend({ reservations_confirmees: z.number().nullable() });
export const placesSchema = z.object({ places_prises: z.array(z.number()) });
// GET /lignes adds the station names; tarif and distance_km come back as strings ("12.500", "140.00").
export const ligneSchema = z.object({
  id: z.number(), code: z.string(), station_depart_id: z.number(), station_arrivee_id: z.number(), type: transportSchema,
  tarif: z.string(), distance_km: z.string().nullish(), depart: z.string().nullish(), arrivee: z.string().nullish(),
});
export const vehiculeStatutSchema = z.enum(["actif", "en_panne", "maintenance", "hors_service"]);
// The status route answers without chauffeur_id, places_libres and en_service, so those stay optional.
export const vehiculeSchema = z.object({
  id: z.number(), immatriculation: z.string(), type: transportSchema, numero: z.string().nullish(), capacite: z.number(),
  statut: vehiculeStatutSchema, chauffeur_id: z.number().nullish(), places_libres: z.number().nullish(), en_service: z.boolean().nullish(),
});
// GET /admin/statistiques. Counts are coerced because SQL counts may arrive as strings ("12").
const countSchema = z.coerce.number();
export const statsSchema = z.object({
  reservations: z.object({ total: countSchema, confirmees: countSchema, annulees: countSchema, taux_annulation: countSchema.nullish() }),
  trajets: z.array(z.object({ statut: z.string(), nombre: countSchema })),
  par_ligne: z.array(z.object({ code: z.string(), trajets: countSchema, confirmees: countSchema, annulees: countSchema })),
});
// GET /admin/personnel: drivers and mechanics. A driver's vehicles may come as plates or as vehicle objects.
export const staffRoleSchema = z.enum(["chauffeur", "mecanicien"]);
export const staffSchema = z.looseObject({
  id: z.number(), nom: z.string(), prenom: z.string(), email: z.string(), telephone: z.string().nullish(), role: staffRoleSchema,
  numero_permis: z.string().nullish(), vehicules: z.union([z.string(), z.array(z.union([z.string(), z.looseObject({ immatriculation: z.string() })]))]).nullish(),
});
// POST /admin/personnel answers the user plus the password to hand over, shown once.
export const staffCreatedSchema = z.looseObject({ mot_de_passe_temporaire: z.string().nullish() });
export const louageSchema = z.object({
  vehicule_id: z.number(), immatriculation: z.string(), ligne: z.string(), depart: z.string(), arrivee: z.string(),
  tarif: z.string(), latitude: z.number(), longitude: z.number(), places_libres: z.number(), horodatage: z.string(),
});
export const positionSchema = z.object({
  id: z.number(), vehicule_id: z.number(), latitude: z.number(), longitude: z.number(), places_libres: z.number(), horodatage: z.string(),
});
export const sessionSchema = z.object({ token: z.string(), role: roleSchema });
export const mockReservationSchema = reservationCreatedSchema.extend({ paid: z.boolean(), code: z.string(), utilise: z.boolean(), paid_at: z.string().optional() });

export type Role = z.infer<typeof roleSchema>;
export type TransportType = z.infer<typeof transportSchema>;
export type Station = z.infer<typeof stationSchema>;
export type Horaire = z.infer<typeof horaireSchema>;
export type User = z.infer<typeof userSchema>;
export type LoginResponse = z.infer<typeof loginSchema>;
export interface RegisterInput { nom: string; prenom: string; email: string; mot_de_passe: string; telephone?: string }
export type ReservationCreated = z.infer<typeof reservationCreatedSchema>;
export type Paiement = z.infer<typeof paiementSchema>;
export type Billet = z.infer<typeof billetSchema>;
export type ReservationItem = z.infer<typeof reservationItemSchema>;
export type ScanResponse = z.infer<typeof scanSchema>;
export type Passager = z.infer<typeof passagerSchema>;
export type DriverHoraire = z.infer<typeof driverHoraireSchema>;
export type Places = z.infer<typeof placesSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type Ligne = z.infer<typeof ligneSchema>;
export interface LigneInput { code: string; type: TransportType; station_depart_id: number; station_arrivee_id: number; tarif: number; distance_km?: number }
export type Vehicule = z.infer<typeof vehiculeSchema>;
export type VehiculeStatut = z.infer<typeof vehiculeStatutSchema>;
// POST sends everything but statut; PUT sends all fields.
export interface VehiculeInput { immatriculation: string; type: TransportType; numero?: string; capacite: number; statut: VehiculeStatut }
export type StaffRole = z.infer<typeof staffRoleSchema>;
export type Staff = z.infer<typeof staffSchema>;
export type StaffCreated = z.infer<typeof staffCreatedSchema>;
// numero_permis is required when role is chauffeur; without mot_de_passe the server generates one.
export interface StaffInput { nom: string; prenom: string; email: string; telephone?: string; role: StaffRole; numero_permis?: string; mot_de_passe?: string }
// PUT /admin/personnel/:id: every field is optional.
export interface StaffUpdate { nom?: string; prenom?: string; telephone?: string; role?: StaffRole; numero_permis?: string }
export type Louage = z.infer<typeof louageSchema>;
export type Position = z.infer<typeof positionSchema>;
// POST /positions: 403 when vehicule_id is not assigned to the driver; en_service defaults to true on the server.
export interface PositionInput { vehicule_id: number; latitude: number; longitude: number; places_libres: number; en_service?: boolean }
// POST /horaires: dates are ISO with the Tunisia offset ("2026-12-12T08:00:00+01:00").
export interface AdminHoraireInput { ligne_id: number; vehicule_id: number; date_depart: string; date_arrivee: string }
export type HoraireStatut = z.infer<typeof horaireStatutSchema>;
// PUT /horaires/:id: every field is optional.
export interface HoraireUpdate { date_depart?: string; date_arrivee?: string; statut?: HoraireStatut }
export type MockReservation = z.infer<typeof mockReservationSchema>;
