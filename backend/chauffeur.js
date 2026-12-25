const express = require('express');
const autoriser = require('./middleware');

function parsePositiveId(rawId) {
  if (!/^\d+$/.test(String(rawId || '').trim())) return null;
  const num = Number(rawId);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

// Espace chauffeur : ses véhicules et ses prochains trajets
module.exports = (pool) => {
  const router = express.Router();
  router.use(autoriser('chauffeur'));

  const gererErreur = (res, err) => {
    if (['22P02', '22003'].includes(err.code)) {
      return res.status(400).json({ erreur: 'Données invalides' });
    }
    console.error('Erreur /chauffeur :', err);
    return res.status(500).json({ erreur: 'Erreur serveur' });
  };

  // Véhicules affectés au chauffeur connecté
  router.get('/vehicules', async (req, res) => {
    try {
      const { rows } = await pool.query(
        `SELECT id, immatriculation, type, capacite, places_libres, en_service
         FROM vehicules
         WHERE chauffeur_id = $1
         ORDER BY id`,
        [req.user.id]
      );
      return res.json(rows);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  // Trajets à venir de ses véhicules, avec le nombre de réservations confirmées
  router.get('/horaires', async (req, res) => {
    try {
      const { rows } = await pool.query(
        `SELECT h.id, h.ligne_id, h.date_depart, h.date_arrivee, h.statut,
                h.places_libres, h.vehicule_id, v.immatriculation,
                l.code AS ligne, l.type, l.tarif,
                d.nom AS depart, a.nom AS arrivee,
                COUNT(r.id) FILTER (WHERE r.statut = 'confirmee')::int AS reservations_confirmees
         FROM horaires h
         JOIN vehicules v ON v.id = h.vehicule_id
         JOIN lignes l ON l.id = h.ligne_id
         JOIN stations d ON d.id = l.station_depart_id
         JOIN stations a ON a.id = l.station_arrivee_id
         LEFT JOIN reservations r ON r.horaire_id = h.id
         WHERE v.chauffeur_id = $1
           AND h.statut IN ('planifie', 'en_cours')
           AND h.date_arrivee > NOW()
         GROUP BY h.id, v.id, l.id, d.id, a.id
         ORDER BY h.date_depart`,
        [req.user.id]
      );
      return res.json(rows);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  // Passagers confirmés sur un horaire affecté au chauffeur
  router.get('/horaires/:horaireId/passagers', async (req, res) => {
    const horaireId = parsePositiveId(req.params.horaireId);
    if (!horaireId) {
      return res.status(400).json({ erreur: "Identifiant d'horaire invalide" });
    }

    try {
      const { rows } = await pool.query(
        `SELECT r.id AS reservation_id, r.numero_place, r.statut,
                u.nom, u.prenom, u.telephone,
                COALESCE(b.utilise, false) AS billet_utilise,
                b.date_scan
         FROM reservations r
         JOIN horaires h ON h.id = r.horaire_id
         JOIN vehicules v ON v.id = h.vehicule_id
         JOIN utilisateurs u ON u.id = r.utilisateur_id
         LEFT JOIN billets b ON b.reservation_id = r.id
         WHERE h.id = $1
           AND v.chauffeur_id = $2
           AND r.statut = 'confirmee'
         ORDER BY r.numero_place`,
        [horaireId, req.user.id]
      );
      return res.json(rows);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  return router;
};