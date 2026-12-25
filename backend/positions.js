const express = require('express');
const autoriser = require('./middleware');

function parsePositiveId(rawId) {
  if (!/^\d+$/.test(String(rawId || '').trim())) return null;
  const num = Number(rawId);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

module.exports = (pool) => {
  const router = express.Router();

  const gererErreur = (res, err) => {
    if (['23502', '23514', '22P02', '22003'].includes(err.code)) {
      return res.status(400).json({ erreur: 'Données invalides' });
    }
    console.error('Erreur /positions :', err);
    return res.status(500).json({ erreur: 'Erreur serveur' });
  };

  // L'administrateur affecte un chauffeur à un véhicule
  router.put('/vehicules/:id/chauffeur', autoriser('administrateur'), async (req, res) => {
    const vehiculeId = parsePositiveId(req.params.id);
    if (!vehiculeId) {
      return res.status(400).json({ erreur: 'Identifiant de véhicule invalide' });
    }

    const { email } = req.body || {};
    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ erreur: 'email du chauffeur requis' });
    }

    try {
      const { rows } = await pool.query(
        `UPDATE vehicules v
         SET chauffeur_id = u.id
         FROM utilisateurs u
         WHERE v.id = $1
           AND u.email = LOWER($2)
           AND u.role = 'chauffeur'
         RETURNING v.*`,
        [vehiculeId, email.trim()]
      );
      if (!rows[0]) {
        return res.status(404).json({ erreur: 'Véhicule ou chauffeur introuvable' });
      }
      return res.json(rows[0]);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  // Le chauffeur envoie la position de son véhicule
  router.post('/', autoriser('chauffeur'), async (req, res) => {
    const { vehicule_id, latitude, longitude, places_libres, en_service = true } = req.body || {};

    const lat = typeof latitude === 'number' ? latitude : Number(latitude);
    const lng = typeof longitude === 'number' ? longitude : Number(longitude);

    if (
      !Number.isFinite(lat) || Math.abs(lat) > 90 ||
      !Number.isFinite(lng) || Math.abs(lng) > 180 ||
      !Number.isInteger(places_libres) || places_libres < 0 ||
      typeof en_service !== 'boolean'
    ) {
      return res.status(400).json({
        erreur: 'latitude, longitude et places_libres valides requis',
      });
    }

    let filtreVehiculeId = null;
    if (vehicule_id !== undefined && vehicule_id !== null) {
      filtreVehiculeId = parsePositiveId(vehicule_id);
      if (!filtreVehiculeId) {
        return res.status(400).json({ erreur: 'vehicule_id invalide' });
      }
    }

    try {
      // Une seule requête : mise à jour du véhicule et enregistrement de la position
      const { rows } = await pool.query(
        `WITH v AS (
           UPDATE vehicules
           SET places_libres = $1, en_service = $2
           WHERE id = (
             SELECT id
             FROM vehicules
             WHERE chauffeur_id = $4
               AND ($3::int IS NULL OR id = $3::int)
             ORDER BY id
             LIMIT 1
           )
           AND $1 <= capacite
           RETURNING id
         )
         INSERT INTO positions_gps (vehicule_id, latitude, longitude, places_libres)
         SELECT id, $5, $6, $1
         FROM v
         RETURNING *`,
        [places_libres, en_service, filtreVehiculeId, req.user.id, lat, lng]
      );

      if (!rows[0]) {
        return res.status(403).json({
          erreur: 'Véhicule non affecté à ce chauffeur ou trop de places',
        });
      }
      return res.status(201).json(rows[0]);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  // Le passager voit les louages libres (position de moins de 15 minutes)
  router.get('/louages', autoriser('passager'), async (req, res) => {
    try {
      const { rows } = await pool.query(
        `SELECT v.id AS vehicule_id, v.immatriculation, v.places_libres,
                p.latitude, p.longitude, p.horodatage,
                COALESCE(t.ligne, '') AS ligne,
                COALESCE(t.depart, '') AS depart,
                COALESCE(t.arrivee, '') AS arrivee,
                COALESCE(t.tarif, 0)::numeric(8,3) AS tarif
         FROM vehicules v
         JOIN LATERAL (
           SELECT latitude, longitude, horodatage
           FROM positions_gps
           WHERE vehicule_id = v.id
           ORDER BY horodatage DESC
           LIMIT 1
         ) p ON true
         LEFT JOIN LATERAL (
           SELECT l.code AS ligne, l.tarif, d.nom AS depart, a.nom AS arrivee
           FROM horaires h
           JOIN lignes l ON l.id = h.ligne_id
           JOIN stations d ON d.id = l.station_depart_id
           JOIN stations a ON a.id = l.station_arrivee_id
           WHERE h.vehicule_id = v.id
             AND h.statut IN ('planifie', 'en_cours')
             AND h.date_arrivee > NOW()
           ORDER BY h.date_depart
           LIMIT 1
         ) t ON true
         WHERE v.type = 'louage'
           AND v.en_service
           AND v.places_libres > 0
           AND p.horodatage > NOW() - INTERVAL '15 minutes'
         ORDER BY v.id`
      );
      return res.json(rows);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  return router;
};