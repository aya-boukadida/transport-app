const express = require('express');
const autoriser = require('./middleware');

function parsePositiveId(rawId) {
  if (!/^\d+$/.test(String(rawId || '').trim())) return null;
  const num = Number(rawId);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

module.exports = (pool) => {
  const router = express.Router();
  router.use(autoriser('administrateur'));

  const gererErreur = (res, err) => {
    if (err.code === '23505') {
      return res.status(409).json({ erreur: 'Immatriculation déjà utilisée' });
    }
    if (err.code === '23503') {
      return res.status(409).json({ erreur: 'Véhicule utilisé par un horaire' });
    }
    if (['23502', '23514', '22P02', '22001', '22003'].includes(err.code)) {
      return res.status(400).json({ erreur: 'Données invalides' });
    }
    console.error('Erreur /vehicules :', err);
    return res.status(500).json({ erreur: 'Erreur serveur' });
  };

  const introuvable = (res) => res.status(404).json({ erreur: 'Véhicule introuvable' });

  router.get('/', async (req, res) => {
    try {
      const { rows } = await pool.query('SELECT * FROM vehicules ORDER BY id');
      return res.json(rows);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  router.post('/', async (req, res) => {
    const { immatriculation, type, numero, capacite, statut } = req.body || {};
    const immClean = typeof immatriculation === 'string' ? immatriculation.trim() : immatriculation;
    const typeClean = typeof type === 'string' ? type.trim() : type;
    const numClean = typeof numero === 'string' && numero.trim() ? numero.trim() : null;
    const statutClean = typeof statut === 'string' && statut.trim() ? statut.trim() : null;

    try {
      const { rows } = await pool.query(
        `INSERT INTO vehicules (immatriculation, type, numero, capacite, places_libres, statut)
         VALUES ($1, $2, $3, $4, $4, COALESCE($5, 'actif'))
         RETURNING *`,
        [immClean, typeClean, numClean, capacite, statutClean]
      );
      return res.status(201).json(rows[0]);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  const mettreAJourVehicule = async (req, res) => {
    const vehiculeId = parsePositiveId(req.params.id);
    if (!vehiculeId) {
      return res.status(400).json({ erreur: 'Identifiant de véhicule invalide' });
    }

    const { immatriculation, type, numero, capacite, statut } = req.body || {};

    try {
      const currentRes = await pool.query('SELECT * FROM vehicules WHERE id = $1', [vehiculeId]);
      const current = currentRes.rows[0];
      if (!current) return introuvable(res);

      const nextImm =
        immatriculation !== undefined
          ? (typeof immatriculation === 'string' ? immatriculation.trim() : immatriculation)
          : current.immatriculation;
      const nextType =
        type !== undefined
          ? (typeof type === 'string' ? type.trim() : type)
          : current.type;
      const nextNum =
        numero !== undefined
          ? (typeof numero === 'string' && numero.trim() ? numero.trim() : null)
          : current.numero;
      const nextCap = capacite !== undefined ? capacite : current.capacite;
      const nextStatut =
        statut !== undefined && statut !== null && String(statut).trim() !== ''
          ? String(statut).trim()
          : current.statut;

      const { rows } = await pool.query(
        `UPDATE vehicules
         SET immatriculation = $1,
             type = $2,
             numero = $3,
             capacite = $4,
             places_libres = LEAST(COALESCE(places_libres, $4), $4),
             statut = $5
         WHERE id = $6
         RETURNING *`,
        [nextImm, nextType, nextNum, nextCap, nextStatut, vehiculeId]
      );

      if (!rows[0]) return introuvable(res);
      return res.json(rows[0]);
    } catch (err) {
      return gererErreur(res, err);
    }
  };

  router.put('/:id', mettreAJourVehicule);
  router.patch('/:id', mettreAJourVehicule);

  router.delete('/:id', async (req, res) => {
    const vehiculeId = parsePositiveId(req.params.id);
    if (!vehiculeId) {
      return res.status(400).json({ erreur: 'Identifiant de véhicule invalide' });
    }

    try {
      const { rowCount } = await pool.query('DELETE FROM vehicules WHERE id = $1', [vehiculeId]);
      if (!rowCount) return introuvable(res);
      return res.status(204).end();
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  return router;
};