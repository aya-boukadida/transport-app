const express = require('express');
const autoriser = require('./middleware');

function parsePositiveId(rawId) {
  if (!/^\d+$/.test(String(rawId || '').trim())) return null;
  const num = Number(rawId);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

// Paiement SIMULÉ : aucune donnée bancaire n'est demandée ni enregistrée
module.exports = (pool) => {
  const router = express.Router();
  router.use(autoriser('passager'));

  const gererErreur = (res, err) => {
    if (err.code === '23505') {
      return res.status(409).json({ erreur: 'Réservation déjà payée' });
    }
    if (['22P02', '22003'].includes(err.code)) {
      return res.status(400).json({ erreur: 'Données invalides' });
    }
    console.error('Erreur /paiements :', err);
    return res.status(500).json({ erreur: 'Erreur serveur' });
  };

  // Le montant vient du tarif de la ligne, jamais du client
  router.post('/', async (req, res) => {
    const reservationId = parsePositiveId(req.body?.reservation_id);
    if (!reservationId) {
      return res.status(400).json({ erreur: 'reservation_id invalide' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const { rows } = await client.query(
        `INSERT INTO paiements (reservation_id, montant)
         SELECT r.id, l.tarif
         FROM reservations r
         JOIN horaires h ON h.id = r.horaire_id
         JOIN lignes l ON l.id = h.ligne_id
         WHERE r.id = $1
           AND r.utilisateur_id = $2
           AND r.statut = 'confirmee'
         FOR UPDATE OF r
         RETURNING *`,
        [reservationId, req.user.id]
      );

      if (!rows[0]) {
        await client.query('ROLLBACK');
        return res.status(404).json({ erreur: 'Réservation confirmée introuvable' });
      }

      await client.query('COMMIT');
      return res.status(201).json(rows[0]);
    } catch (err) {
      await client.query('ROLLBACK');
      return gererErreur(res, err);
    } finally {
      client.release();
    }
  });

  router.get('/', async (req, res) => {
    try {
      const { rows } = await pool.query(
        `SELECT p.*
         FROM paiements p
         JOIN reservations r ON r.id = p.reservation_id
         WHERE r.utilisateur_id = $1
         ORDER BY p.date_paiement DESC`,
        [req.user.id]
      );
      return res.json(rows);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  router.get('/reservation/:reservationId', async (req, res) => {
    const reservationId = parsePositiveId(req.params.reservationId);
    if (!reservationId) {
      return res.status(400).json({ erreur: 'Identifiant de réservation invalide' });
    }

    try {
      const { rows } = await pool.query(
        `SELECT p.*
         FROM paiements p
         JOIN reservations r ON r.id = p.reservation_id
         WHERE p.reservation_id = $1
           AND r.utilisateur_id = $2
         ORDER BY p.date_paiement DESC`,
        [reservationId, req.user.id]
      );
      return res.json(rows);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  return router;
};