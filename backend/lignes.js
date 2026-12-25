const express = require('express');
const autoriser = require('./middleware');

function parsePositiveId(rawId) {
  if (!/^\d+$/.test(String(rawId || '').trim())) return null;
  const num = Number(rawId);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

module.exports = (pool) => {
  const router = express.Router();
  const admin = autoriser('administrateur');

  const gererErreur = (res, err) => {
    if (err.code === '23505') {
      return res.status(409).json({ erreur: 'Code de ligne déjà utilisé' });
    }
    if (err.code === '23503') {
      return res.status(409).json({ erreur: 'Station inexistante ou ligne référencée ailleurs' });
    }
    if (['23502', '23514', '22P02', '22001', '22003'].includes(err.code)) {
      return res.status(400).json({ erreur: 'Données invalides' });
    }
    console.error('Erreur /lignes :', err);
    return res.status(500).json({ erreur: 'Erreur serveur' });
  };

  const introuvable = (res) => res.status(404).json({ erreur: 'Ligne introuvable' });

  const valeurs = (b = {}) => [
    typeof b.code === 'string' ? b.code.trim() : b.code,
    typeof b.type === 'string' ? b.type.trim() : b.type,
    b.station_depart_id,
    b.station_arrivee_id,
    b.tarif,
    b.distance_km ?? null,
  ];

  // Consultation : ouverte à tous
  router.get('/', async (req, res) => {
    try {
      const { rows } = await pool.query(
        `SELECT l.*, d.nom AS depart, d.ville AS ville_depart,
                a.nom AS arrivee, a.ville AS ville_arrivee
         FROM lignes l
         JOIN stations d ON d.id = l.station_depart_id
         JOIN stations a ON a.id = l.station_arrivee_id
         ORDER BY l.id`
      );
      return res.json(rows);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  router.post('/', admin, async (req, res) => {
    const b = req.body || {};
    if (
      b.station_depart_id !== undefined &&
      b.station_arrivee_id !== undefined &&
      String(b.station_depart_id) === String(b.station_arrivee_id)
    ) {
      return res.status(400).json({ erreur: 'La station de départ et d’arrivée doivent être différentes' });
    }

    try {
      const { rows } = await pool.query(
        `INSERT INTO lignes (code, type, station_depart_id, station_arrivee_id, tarif, distance_km)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        valeurs(b)
      );
      return res.status(201).json(rows[0]);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  router.put('/:id', admin, async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) return res.status(400).json({ erreur: 'Identifiant de ligne invalide' });

    const b = req.body || {};
    if (
      b.station_depart_id !== undefined &&
      b.station_arrivee_id !== undefined &&
      String(b.station_depart_id) === String(b.station_arrivee_id)
    ) {
      return res.status(400).json({ erreur: 'La station de départ et d’arrivée doivent être différentes' });
    }

    try {
      const { rows } = await pool.query(
        `UPDATE lignes
         SET code = $1, type = $2, station_depart_id = $3,
             station_arrivee_id = $4, tarif = $5, distance_km = $6
         WHERE id = $7 RETURNING *`,
        [...valeurs(b), id]
      );
      if (!rows[0]) return introuvable(res);
      return res.json(rows[0]);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  router.patch('/:id', admin, async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) return res.status(400).json({ erreur: 'Identifiant de ligne invalide' });

    try {
      const currentRes = await pool.query('SELECT * FROM lignes WHERE id = $1', [id]);
      const current = currentRes.rows[0];
      if (!current) return introuvable(res);

      const b = req.body || {};
      const nextCode = b.code !== undefined ? (typeof b.code === 'string' ? b.code.trim() : b.code) : current.code;
      const nextType = b.type !== undefined ? (typeof b.type === 'string' ? b.type.trim() : b.type) : current.type;
      const nextDepart = b.station_depart_id !== undefined ? b.station_depart_id : current.station_depart_id;
      const nextArrivee = b.station_arrivee_id !== undefined ? b.station_arrivee_id : current.station_arrivee_id;
      const nextTarif = b.tarif !== undefined ? b.tarif : current.tarif;
      const nextDistance = b.distance_km !== undefined ? b.distance_km : current.distance_km;

      if (String(nextDepart) === String(nextArrivee)) {
        return res.status(400).json({ erreur: 'La station de départ et d’arrivée doivent être différentes' });
      }

      const { rows } = await pool.query(
        `UPDATE lignes
         SET code = $1, type = $2, station_depart_id = $3,
             station_arrivee_id = $4, tarif = $5, distance_km = $6
         WHERE id = $7 RETURNING *`,
        [nextCode, nextType, nextDepart, nextArrivee, nextTarif, nextDistance, id]
      );
      return res.json(rows[0]);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  router.delete('/:id', admin, async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) return res.status(400).json({ erreur: 'Identifiant de ligne invalide' });

    try {
      const { rowCount } = await pool.query('DELETE FROM lignes WHERE id = $1', [id]);
      if (!rowCount) return introuvable(res);
      return res.status(204).end();
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  return router;
};