const express = require('express');
const autoriser = require('./middleware');

function parsePositiveId(rawId) {
  if (!/^\d+$/.test(String(rawId || '').trim())) return null;
  const num = Number(rawId);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

module.exports = (pool) => {
  const router = express.Router();

  const erreurServeur = (res, err) => {
    if (['22P02', '22003'].includes(err.code)) {
      return res.status(400).json({ erreur: 'Données invalides' });
    }
    console.error('Erreur /admin :', err);
    return res.status(500).json({ erreur: 'Erreur serveur' });
  };

  // Liste des passagers d'un trajet (administrateur ou chauffeur affecté au trajet)
  router.get('/horaires/:id/passagers', autoriser('administrateur', 'chauffeur'), async (req, res) => {
    const horaireId = parsePositiveId(req.params.id);
    if (!horaireId) {
      return res.status(400).json({ erreur: "Identifiant d'horaire invalide" });
    }

    try {
      const horaireRes = await pool.query(
        `SELECT h.id, v.chauffeur_id
         FROM horaires h
         JOIN vehicules v ON v.id = h.vehicule_id
         WHERE h.id = $1`,
        [horaireId]
      );
      const horaire = horaireRes.rows[0];
      if (!horaire) {
        return res.status(404).json({ erreur: 'Horaire introuvable' });
      }

      if (req.user.role === 'chauffeur' && horaire.chauffeur_id !== req.user.id) {
        return res.status(403).json({ erreur: 'Accès refusé à ce trajet' });
      }

      const { rows } = await pool.query(
        `SELECT r.id AS reservation_id, r.numero_place,
                u.nom, u.prenom, u.telephone,
                COALESCE(b.utilise, false) AS embarque
         FROM reservations r
         JOIN utilisateurs u ON u.id = r.utilisateur_id
         LEFT JOIN billets b ON b.reservation_id = r.id
         WHERE r.horaire_id = $1
           AND r.statut = 'confirmee'
         ORDER BY r.numero_place`,
        [horaireId]
      );
      return res.json(rows);
    } catch (err) {
      return erreurServeur(res, err);
    }
  });

  // Statistiques : trajets, réservations et annulations
  router.get('/statistiques', autoriser('administrateur'), async (_req, res) => {
    try {
      const [reservations, trajets, lignes] = await Promise.all([
        pool.query(
          `SELECT COUNT(*)::int AS total,
                  COUNT(*) FILTER (WHERE statut = 'confirmee')::int AS confirmees,
                  COUNT(*) FILTER (WHERE statut = 'annulee')::int AS annulees,
                  COALESCE(
                    ROUND(
                      100.0 * COUNT(*) FILTER (WHERE statut = 'annulee') / NULLIF(COUNT(*), 0),
                      1
                    ),
                    0
                  )::float AS taux_annulation
           FROM reservations`
        ),
        pool.query(
          `SELECT statut, COUNT(*)::int AS nombre
           FROM horaires
           GROUP BY statut
           ORDER BY statut`
        ),
        pool.query(
          `SELECT l.code,
                  COUNT(DISTINCT h.id)::int AS trajets,
                  COUNT(r.id) FILTER (WHERE r.statut = 'confirmee')::int AS confirmees,
                  COUNT(r.id) FILTER (WHERE r.statut = 'annulee')::int AS annulees
           FROM lignes l
           LEFT JOIN horaires h ON h.ligne_id = l.id
           LEFT JOIN reservations r ON r.horaire_id = h.id
           GROUP BY l.id, l.code
           ORDER BY l.code`
        ),
      ]);

      return res.json({
        reservations: reservations.rows[0],
        trajets: trajets.rows,
        par_ligne: lignes.rows,
      });
    } catch (err) {
      return erreurServeur(res, err);
    }
  });

  return router;
};