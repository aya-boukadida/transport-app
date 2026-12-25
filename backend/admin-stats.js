// admin-stats.js : GET /admin/stats?jours=7|14|30
// Written against transport_db_backup.sql.
const express = require('express');
const autoriser = require('./middleware');

module.exports = (pool) => {
  const router = express.Router();

  router.get('/stats', autoriser('administrateur'), async (req, res) => {
    const rawJours = req.query.jours === undefined ? '14' : String(req.query.jours).trim();
    if (!/^\d+$/.test(rawJours)) {
      return res.status(400).json({ erreur: 'jours invalide' });
    }

    const jours = Number(rawJours);
    if (![7, 14, 30].includes(jours)) {
      return res.status(400).json({ erreur: 'jours invalide' });
    }

    try {
      // Per line, for trips that left during the period (cancelled trips are ignored).
      // Revenue = money actually received: payments with statut 'valide' on confirmed bookings.
      const [parLigne, parJour] = await Promise.all([
        pool.query(
          `WITH trips AS (
             SELECT h.id, h.ligne_id, v.capacite
             FROM horaires h
             JOIN vehicules v ON v.id = h.vehicule_id
             WHERE h.statut <> 'annule'
               AND h.date_depart >= NOW() - make_interval(days => $1::int)
               AND h.date_depart <= NOW() + make_interval(days => $1::int)
           ),
           seats AS (
             SELECT ligne_id, SUM(capacite)::int AS places_offertes
             FROM trips
             GROUP BY ligne_id
           ),
           bookings AS (
             SELECT t.ligne_id,
                    COUNT(r.id)::int AS reservations,
                    COUNT(r.id) FILTER (WHERE r.statut = 'annulee')::int AS annulees,
                    COALESCE(SUM(p.montant) FILTER (WHERE r.statut = 'confirmee'), 0) AS revenu
             FROM trips t
             JOIN reservations r ON r.horaire_id = t.id
             LEFT JOIN paiements p ON p.reservation_id = r.id AND p.statut = 'valide'
             GROUP BY t.ligne_id
           )
           SELECT l.id AS ligne_id,
                  l.code,
                  COALESCE(b.reservations, 0)    AS reservations,
                  COALESCE(b.annulees, 0)        AS annulees,
                  COALESCE(s.places_offertes, 0) AS places_offertes,
                  COALESCE(b.revenu, 0)::numeric(12,3)::text AS revenu
           FROM lignes l
           LEFT JOIN seats s    ON s.ligne_id = l.id
           LEFT JOIN bookings b ON b.ligne_id = l.id
           ORDER BY l.code`,
          [jours]
        ),

        // Per day: bookings made that day (Tunisia time), one row per day, oldest first.
        pool.query(
          `SELECT to_char(d, 'YYYY-MM-DD') AS date, COALESCE(c.n, 0)::int AS reservations
           FROM generate_series(
                  (NOW() AT TIME ZONE 'Africa/Tunis')::date - ($1::int - 1),
                  (NOW() AT TIME ZONE 'Africa/Tunis')::date,
                  interval '1 day'
                ) AS d
           LEFT JOIN (
             SELECT (date_reservation AT TIME ZONE 'Africa/Tunis')::date AS jour, COUNT(*) AS n
             FROM reservations
             GROUP BY 1
           ) c ON c.jour = d::date
           ORDER BY d`,
          [jours]
        ),
      ]);

      return res.json({
        jours,
        par_ligne: parLigne.rows,
        par_jour: parJour.rows,
      });
    } catch (err) {
      console.error('GET /admin/stats:', err);
      return res.status(500).json({ erreur: 'Erreur serveur' });
    }
  });

  return router;
};