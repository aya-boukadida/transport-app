# Documentation de l'API – Application de gestion de transport


## Généralités

- Technologies : Node.js, Express, PostgreSQL
- Format des données : JSON (en-tête `Content-Type: application/json`)
- Routes protégées : en-tête `Authorization: Bearer <token>`. Le jeton expire après 2 heures.
- Rôles : `passager`, `chauffeur`, `mecanicien`, `administrateur`
- Les mots de passe sont enregistrés hachés (`bcryptjs`).

## Résumé des routes

| Méthode | Route | Description | Accès | Testée |
|---|---|---|---|---|
| GET | `/health` | Vérifier le serveur | Public | Oui |
| GET | `/db-check` | Vérifier la base de données | Public | Oui |
| GET | `/stations` | Lister les stations | Public | Oui |
| POST | `/auth/register` | Créer un compte passager | Public | Oui |
| POST | `/auth/login` | Se connecter | Public | Oui |
| GET | `/profil/me` | Obtenir le profil connecté | Passager, chauffeur, mécanicien, administrateur | Oui |
| GET | `/vehicules` | Lister les véhicules | Administrateur | Oui |
| POST | `/vehicules` | Ajouter un véhicule | Administrateur | Oui |
| PUT | `/vehicules/:id` | Modifier un véhicule | Administrateur | Oui |
| DELETE | `/vehicules/:id` | Supprimer un véhicule | Administrateur | Oui |
| PUT | `/admin/vehicules/:id/statut` | Déclarer un véhicule `en_panne` ou `actif` | Administrateur | Oui |
| GET | `/admin/personnel` | Lister le personnel (`chauffeur` et `mecanicien`) | Administrateur | Oui |
| POST | `/admin/personnel` | Créer un chauffeur ou un mécanicien | Administrateur | Oui |
| PUT | `/admin/personnel/:id` | Modifier les informations ou le rôle d'un membre du personnel | Administrateur | Oui |
| DELETE | `/admin/personnel/:id` | Retirer le rôle (rétrograde en `passager`) | Administrateur | Oui |
| GET | `/mecanicien/vehicules` | Lister les véhicules (ceux `en_panne` en premier) | Mécanicien | Oui |
| PUT | `/mecanicien/vehicules/:id/reparer` | Remettre un véhicule en état `actif` | Mécanicien | Oui |
| GET | `/lignes` | Lister les lignes | Public | Oui |
| POST | `/lignes` | Ajouter une ligne | Administrateur | Oui |
| PUT | `/lignes/:id` | Modifier une ligne | Administrateur | Oui |
| DELETE | `/lignes/:id` | Supprimer une ligne | Administrateur | Oui |
| GET | `/horaires` | Rechercher des horaires | Public | Oui |
| POST | `/horaires` | Ajouter un horaire | Administrateur | Oui |
| PUT | `/horaires/:id` | Modifier un horaire | Administrateur | Oui |
| DELETE | `/horaires/:id` | Supprimer un horaire | Administrateur | Oui |
| GET | `/reservations/places/:horaireId` | Places déjà prises | Passager | Oui |
| GET | `/reservations` | Historique du passager | Passager | Oui |
| POST | `/reservations` | Réserver une place | Passager | Oui |
| PUT | `/reservations/:id` | Modifier une réservation | Passager | Oui |
| DELETE | `/reservations/:id` | Annuler une réservation | Passager | Oui |
| GET | `/billets/:reservationId` | Obtenir le billet QR | Passager | Oui |
| POST | `/billets/scan` | Valider un billet | Chauffeur | Oui |
| GET | `/admin/horaires/:id/passagers` | Liste des passagers | Administrateur, chauffeur | Oui |
| GET | `/admin/statistiques` | Statistiques | Administrateur | Oui |
| POST | `/paiements` | Payer une réservation (simulé) | Passager | Oui |
| GET | `/paiements` | Historique des paiements | Passager | Oui |
| PUT | `/positions/affectation/:vehiculeId` | Affecter un chauffeur | Administrateur | Oui |
| POST | `/positions` | Envoyer la position | Chauffeur | Oui |
| GET | `/positions/louages` | Voir les louages libres | Passager | Oui |
| POST | `/rapports` | Enregistrer un rapport | Administrateur | Oui |
| GET | `/rapports` | Lister les rapports | Administrateur | Oui |
| GET | `/rapports/:id/export` | Exporter en CSV | Administrateur | Oui |

## Codes de réponse

| Code | Signification |
|---|---|
| 200 | Succès |
| 201 | Élément créé |
| 204 | Élément supprimé ou rôle retiré (réponse vide) |
| 400 | Données manquantes ou invalides |
| 401 | Non connecté, jeton invalide ou identifiants incorrects |
| 403 | Rôle non autorisé |
| 404 | Élément introuvable |
| 409 | Conflit (doublon, véhicule déjà actif ou élément utilisé ailleurs) |
| 429 | Trop de tentatives de connexion |
| 500 | Erreur serveur |

Les erreurs des routes d'authentification et de gestion ont la forme `{ "erreur": "..." }`.
Les routes de test `/db-check` et `/stations` répondent `{ "status": "erreur", "message": "..." }`.

## Tests

- `GET /health` retourne `status`, `serveur` et `heure`.
- `GET /db-check` retourne `status`, `heure`, `base` et `ip_base`.
- `GET /stations` retourne une liste : `[{ "id": 1, "nom": "Tunis", "ville": "Tunis" }]`

## Authentification

### POST /auth/register

`telephone` est facultatif. `mot_de_passe` : 8 caractères minimum. Le rôle est toujours `passager`.

```json
{ "nom": "Test", "prenom": "User", "email": "test@example.com", "mot_de_passe": "Test12345" }
```

Réponse 201 :

```json
{ "id": 1, "nom": "Test", "prenom": "User", "email": "test@example.com", "role": "passager" }
```

Erreurs : 400 (champs invalides), 409 (email déjà utilisé).

### POST /auth/login

Permet la connexion de tout rôle (`passager`, `chauffeur`, `mecanicien`, `administrateur`).

```json
{ "email": "test@example.com", "mot_de_passe": "Test12345" }
```

Réponse 200 :

```json
{ "token": "<jeton JWT>", "role": "passager" }
```

Erreurs : 400 (champs manquants), 401 (email ou mot de passe incorrect), 429 (après 5 échecs pour la même adresse et le même email : blocage jusqu'à 15 minutes).

## Véhicules (administrateur)

- `type` : `train`, `bus` ou `louage`
- `statut` : `actif`, `en_panne`, `maintenance` ou `hors_service`
- `numero` est facultatif.

### POST /vehicules

```json
{ "immatriculation": "123 TU 4567", "type": "bus", "numero": "B01", "capacite": 50 }
```

Réponse 201 : le véhicule créé, avec `id`, `statut`, `chauffeur_id`, `places_libres` et `en_service`.

### PUT /vehicules/:id

Envoyer tous les champs, y compris `statut`.

```json
{ "immatriculation": "123 TU 4567", "type": "bus", "numero": "B01", "capacite": 50, "statut": "maintenance" }
```

### PUT /admin/vehicules/:id/statut

Permet à l'administrateur de déclarer un véhicule en panne (`en_panne`, ce qui passe également `en_service` à `false`) ou de nouveau fonctionnel (`actif`).

```json
{ "statut": "en_panne" }
```

Réponse 200 :

```json
{ "id": 3, "immatriculation": "BUS-201", "type": "bus", "numero": "201", "capacite": 50, "statut": "en_panne" }
```

Erreurs : 400 (`id` ou `statut` invalide), 404 (`Vehicule introuvable`).

### GET /vehicules et DELETE /vehicules/:id

Aucun corps. La suppression est refusée (409) si le véhicule est utilisé par un horaire.

## Gestion du personnel (administrateur)

Permet de créer et gérer les comptes ayant le rôle `chauffeur` ou `mecanicien`.

### GET /admin/personnel

Retourne la liste des chauffeurs et mécaniciens triés par rôle, nom et prénom, accompagnée des véhicules affectés (`vehicules`) pour les chauffeurs.

### POST /admin/personnel

`telephone` est facultatif. `numero_permis` est obligatoire uniquement si `role` vaut `"chauffeur"`. Si `mot_de_passe` est omis, un mot de passe temporaire aléatoire est généré (sinon 8 caractères minimum).

```json
{ "nom": "Trabelsi", "prenom": "Sami", "email": "mecano@test.tn", "telephone": "20123456", "role": "mecanicien" }
```

Réponse 201 (affiche `mot_de_passe_temporaire` une seule fois pour la première connexion) :

```json
{
  "id": 24,
  "nom": "Trabelsi",
  "prenom": "Sami",
  "email": "mecano@test.tn",
  "telephone": "20123456",
  "role": "mecanicien",
  "numero_permis": null,
  "date_creation": "2026-12-11T13:57:43.355Z",
  "mot_de_passe_temporaire": "g097UmMqlm4"
}
```

Erreurs : 400 (champs manquants ou invalides), 409 (`Email deja utilise`).

### PUT /admin/personnel/:id

Champs facultatifs : `nom`, `prenom`, `telephone`, `role` (`chauffeur` ou `mecanicien`), `numero_permis`. Si le rôle passe de `chauffeur` à `mecanicien`, `numero_permis` est effacé et le véhicule affecté est détaché (`chauffeur_id = NULL`).

```json
{ "role": "chauffeur", "numero_permis": "PERM-TN-9010" }
```

Erreurs : 400 (`id` ou `role` invalide), 404 (`Personne introuvable`).

### DELETE /admin/personnel/:id

Retire le rôle du membre du personnel sans supprimer son compte utilisateur (le rôle redevient `passager`, `numero_permis` passe à `NULL` et ses véhicules affectés sont libérés).

Réponse : `204` (corps vide). Erreur : 404 (`Personne introuvable`).

## Maintenance (mécanicien)

Routes réservées au rôle `mecanicien`.

### GET /mecanicien/vehicules

Retourne tous les véhicules (`id`, `immatriculation`, `type`, `numero`, `capacite`, `statut`), en affichant ceux qui ne sont pas `actif` (notamment `en_panne`) en tête de liste.

### PUT /mecanicien/vehicules/:id/reparer

Marque un véhicule réparé en repassant son statut à `actif` (uniquement si son statut actuel est différent de `actif`).

Aucun corps requis.

Réponse 200 :

```json
{ "id": 3, "immatriculation": "BUS-201", "type": "bus", "numero": "201", "capacite": 50, "statut": "actif" }
```

Erreurs : 400 (`id` invalide), 404 (`Vehicule introuvable`), 409 (`Vehicule deja en etat de marche`).

## Lignes

### GET /lignes

Retourne les lignes avec les noms des stations (`depart`, `arrivee`).

### POST /lignes et PUT /lignes/:id

Tous les champs sont requis, sauf `distance_km`.

```json
{ "code": "TEST-TN-SO", "type": "bus", "station_depart_id": 1, "station_arrivee_id": 2, "tarif": 12.5, "distance_km": 140 }
```

Dans les réponses, `tarif` et `distance_km` sont des chaînes (`"12.500"`, `"140.00"`).

### DELETE /lignes/:id

Supprime aussi les horaires sans réservation de la ligne. Refusée (409) si un horaire a des réservations.

## Horaires

### GET /horaires

Filtres facultatifs : `/horaires?depart=1&arrivee=2` (identifiants des stations).
Chaque résultat contient aussi `ligne`, `type`, `tarif`, `depart` et `arrivee`.

### POST /horaires

Le véhicule doit être `actif` et du même type que la ligne. `places_libres` est égal à sa capacité.

```json
{ "ligne_id": 4, "vehicule_id": 4, "date_depart": "2026-12-01T08:00:00+01:00", "date_arrivee": "2026-12-01T10:30:00+01:00" }
```

Réponse 201 :

```json
{ "id": 4, "ligne_id": 4, "vehicule_id": 4, "date_depart": "2026-12-01T07:00:00.000Z",
  "date_arrivee": "2026-12-01T09:30:00.000Z", "places_libres": 50, "statut": "planifie" }
```

Les dates sont retournées en UTC (Tunisie : UTC+1).

### PUT /horaires/:id

Champs facultatifs : `date_depart`, `date_arrivee`, `statut` (`planifie`, `en_cours`, `termine`, `annule`).

```json
{ "statut": "annule" }
```

### DELETE /horaires/:id

Refusée (409) si l'horaire a des réservations : il faut alors l'annuler.

## Réservations (passager)

Chaque passager n'accède qu'à ses propres réservations. `horaire_id` et `numero_place` sont des nombres.

### POST /reservations

```json
{ "horaire_id": 4, "numero_place": 5 }
```

Réponse 201 :

```json
{ "id": 1, "utilisateur_id": 1, "horaire_id": 4, "numero_place": 5,
  "date_reservation": "2026-11-26T11:52:09.555Z", "statut": "confirmee" }
```

Erreurs : 400 (numéro de place invalide), 404 (horaire introuvable), 409 (place déjà réservée, trajet complet, parti ou non ouvert).

### PUT /reservations/:id

Champs facultatifs : `numero_place`, `horaire_id`.

```json
{ "numero_place": 6 }
```

### DELETE /reservations/:id

Passe le statut à `annulee`. La réservation reste dans l'historique. Refusée (409) si elle est déjà annulée ou si le trajet est parti.

### GET /reservations et GET /reservations/places/:horaireId

La première route retourne l'historique avec les détails du trajet. La seconde retourne `{ "places_prises": [5, 10] }`.

## Billets QR

### GET /billets/:reservationId

Retourne `reservation_id`, `code_qr`, `utilise` et `image` (QR au format data URL). Le code contient la réservation, le trajet et la place, avec une signature.

### POST /billets/scan (chauffeur)

```json
{ "code": "<texte lu dans le QR>" }
```

Réponse 200 :

```json
{ "valide": true, "passager": "User Test", "horaire_id": 4, "numero_place": 10,
  "date_scan": "2026-11-26T12:11:53.162Z" }
```

Erreurs : 404 (billet invalide), 409 (billet déjà utilisé, réservation ou trajet non valable).

## Administration

### GET /admin/horaires/:id/passagers

Retourne les réservations confirmées : `reservation_id`, `numero_place`, `nom`, `prenom`, `telephone`, `embarque`.

### GET /admin/statistiques

```json
{
  "reservations": { "total": 2, "confirmees": 1, "annulees": 1, "taux_annulation": 50 },
  "trajets": [ { "statut": "planifie", "nombre": 4 } ],
  "par_ligne": [ { "code": "TEST-TN-SO", "trajets": 1, "confirmees": 1, "annulees": 1 } ]
}
```

## Paiements (simulés)

Aucune transaction bancaire réelle. Le billet QR peut être obtenu sans paiement.

### POST /paiements et GET /paiements

```json
{ "reservation_id": 7 }
```

Le montant vient du tarif de la ligne. Réponse 201 : `id`, `reservation_id`, `montant`, `methode` (`simule`), `statut` (`valide`), `date_paiement`.
Erreurs : 404 (réservation confirmée introuvable), 409 (déjà payée).

L'annulation d'une réservation payée passe le paiement à `rembourse`.
Une réservation payée ne peut pas passer à un trajet d'un tarif différent (409).

## Positions GPS et louages

### PUT /positions/affectation/:vehiculeId

```json
{ "email": "chauffeur@example.com" }
```

### POST /positions

Seul le chauffeur affecté au véhicule peut envoyer sa position. `en_service` est facultatif (`true` par défaut).

```json
{ "vehicule_id": 1, "latitude": 36.8065, "longitude": 10.1815, "places_libres": 3 }
```

### GET /positions/louages

Retourne les louages en service, avec des places libres et une position de moins de 15 minutes.

## Rapports

### POST /rapports

```json
{ "date_debut": "2026-11-01", "date_fin": "2026-11-30" }
```

La période porte sur la date de réservation (heure de Tunisie).

### GET /rapports et GET /rapports/:id/export

La première route liste les rapports enregistrés. La seconde retourne un fichier CSV (séparateur `;`, UTF-8),
calculé au moment de l'export : `ligne`, `confirmees`, `annulees`, `montant_encaisse`.
Dans Excel : Données > À partir d'un fichier texte/CSV, séparateur point-virgule.