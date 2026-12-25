const express = require('express');
const autoriser = require('./middleware');

function parsePositiveId(rawId) {
  if (!/^\d+$/.test(String(rawId || '').trim())) return null;
  const num = Number(rawId);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

module.exports = (pool) => {
  const router = express.Router();
  const mecano = autoriser('mecanicien');

  const erreurServeur = (res, err) => {
    if (['22P02', '22003'].includes(err.code)) {
      return res.status(400).json({ erreur: 'Données invalides' });
    }
    console.error('Erreur /mecanicien :', err);
    return res.status(500).json({ erreur: 'Erreur serveur' });
  };

  // Tous les véhicules, ceux en panne / non actifs d'abord
  router.get('/vehicules', mecano, async (_req, res) => {
    try {
      const r = await pool.query(
        `SELECT id, immatriculation, type, numero, capacite, statut
         FROM vehicules
         ORDER BY (statut = 'actif'), type, immatriculation`
      );
      return res.json(r.rows);
    } catch (e) {
      return erreurServeur(res, e);
    }
  });

  // Le mécanicien remet un véhicule en état de marche
  router.put('/vehicules/:id/reparer', mecano, async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ erreur: 'id invalide' });
    }

    try {
      const r = await pool.query(
        `UPDATE vehicules
         SET statut = 'actif'
         WHERE id = $1 AND statut <> 'actif'
         RETURNING id, immatriculation, type, numero, capacite, statut`,
        [id]
      );
      if (r.rowCount) {
        return res.json(r.rows[0]);
      }

      const existe = await pool.query('SELECT 1 FROM vehicules WHERE id = $1', [id]);
      return res
        .status(existe.rowCount ? 409 : 404)
        .json({
          erreur: existe.rowCount
            ? 'Véhicule déjà en état de marche'
            : 'Véhicule introuvable',
        });
    } catch (e) {
      return erreurServeur(res, e);
    }
  });

  return router;
};