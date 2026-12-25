const express = require('express');
const autoriser = require('./middleware');

function parsePositiveId(val) {
  if (val === undefined || val === null || String(val).trim() === '') return null;
  if (!/^\d+$/.test(String(val).trim())) return NaN;
  const num = Number(val);
  return Number.isSafeInteger(num) && num > 0 ? num : NaN;
}

module.exports = (pool) => {
  const router = express.Router();
  const admin = autoriser('administrateur');

  const gererErreur = (res, err) => {
    if (err.code === '23503') {
      return res.status(409).json({
        erreur: 'Horaire déjà réservé : annulez-le au lieu de le supprimer',
      });
    }
    if (['23502', '23514', '22P02', '22007', '22008', '22003'].includes(err.code)) {
      return res.status(400).json({ erreur: 'Données invalides' });
    }
    console.error('Erreur /horaires :', err);
    return res.status(500).json({ erreur: 'Erreur serveur' });
  };

  const introuvable = (res) => res.status(404).json({ erreur: 'Horaire introuvable' });

  // Recherche des trajets : /horaires?depart=1&arrivee=2&date=YYYY-MM-DD
  router.get('/', async (req, res) => {
    const depart = parsePositiveId(req.query.depart);
    const arrivee = parsePositiveId(req.query.arrivee);
    const dateFiltre = req.query.date ? String(req.query.date).trim() : null;

    if (Number.isNaN(depart) || Number.isNaN(arrivee)) {
      return res.status(400).json({ erreur: 'Paramètres depart ou arrivee invalides' });
    }

    try {
      const { rows } = await pool.query(
        `SELECT h.*, l.code AS ligne, l.type, l.tarif,
                d.nom AS depart, d.ville AS ville_depart,
                a.nom AS arrivee, a.ville AS ville_arrivee
         FROM horaires h
         JOIN lignes l ON l.id = h.ligne_id
         JOIN stations d ON d.id = l.station_depart_id
         JOIN stations a ON a.id = l.station_arrivee_id
         WHERE ($1::int IS NULL OR l.station_depart_id = $1::int)
           AND ($2::int IS NULL OR l.station_arrivee_id = $2::int)
           AND ($3::date IS NULL OR (h.date_depart AT TIME ZONE 'UTC')::date = $3::date)
         ORDER BY h.date_depart`,
        [depart, arrivee, dateFiltre]
      );
      return res.json(rows);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  // Les places libres viennent de la capacité du véhicule
  router.post('/', admin, async (req, res) => {
    const { ligne_id, vehicule_id, date_depart, date_arrivee } = req.body || {};

    if (!ligne_id || !vehicule_id || !date_depart || !date_arrivee) {
      return res.status(400).json({
        erreur: 'ligne_id, vehicule_id, date_depart et date_arrivee sont requis',
      });
    }

    const dDep = new Date(date_depart);
    const dArr = new Date(date_arrivee);
    if (Number.isNaN(dDep.getTime()) || Number.isNaN(dArr.getTime()) || dArr <= dDep) {
      return res.status(400).json({
        erreur: 'date_arrivee doit être postérieure à date_depart',
      });
    }

    try {
      const { rows } = await pool.query(
        `INSERT INTO horaires (ligne_id, vehicule_id, date_depart, date_arrivee, places_libres)
         SELECT l.id, v.id, $3::timestamptz, $4::timestamptz, v.capacite
         FROM vehicules v
         JOIN lignes l ON l.id = $1
         WHERE v.id = $2 AND v.type = l.type AND v.statut = 'actif'
         RETURNING *`,
        [ligne_id, vehicule_id, date_depart, date_arrivee]
      );
      if (!rows[0]) {
        return res.status(400).json({
          erreur: 'Ligne ou véhicule invalide (même type et véhicule actif requis)',
        });
      }
      return res.status(201).json(rows[0]);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  const mettreAJourHoraire = async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id || Number.isNaN(id)) {
      return res.status(400).json({ erreur: "Identifiant d'horaire invalide" });
    }

    const { date_depart, date_arrivee, statut } = req.body || {};

    try {
      const currentRes = await pool.query('SELECT * FROM horaires WHERE id = $1', [id]);
      const current = currentRes.rows[0];
      if (!current) return introuvable(res);

      const nextDepRaw = date_depart || current.date_depart;
      const nextArrRaw = date_arrivee || current.date_arrivee;
      const dDep = new Date(nextDepRaw);
      const dArr = new Date(nextArrRaw);

      if (Number.isNaN(dDep.getTime()) || Number.isNaN(dArr.getTime()) || dArr <= dDep) {
        return res.status(400).json({
          erreur: 'date_arrivee doit être postérieure à date_depart',
        });
      }

      const { rows } = await pool.query(
        `UPDATE horaires
         SET date_depart = COALESCE($1::timestamptz, date_depart),
             date_arrivee = COALESCE($2::timestamptz, date_arrivee),
             statut = COALESCE($3, statut)
         WHERE id = $4
         RETURNING *`,
        [date_depart || null, date_arrivee || null, statut || null, id]
      );
      return res.json(rows[0]);
    } catch (err) {
      return gererErreur(res, err);
    }
  };

  router.put('/:id', admin, mettreAJourHoraire);
  router.patch('/:id', admin, mettreAJourHoraire);

  router.delete('/:id', admin, async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id || Number.isNaN(id)) {
      return res.status(400).json({ erreur: "Identifiant d'horaire invalide" });
    }

    try {
      const { rowCount } = await pool.query('DELETE FROM horaires WHERE id = $1', [id]);
      if (!rowCount) return introuvable(res);
      return res.status(204).end();
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  return router;
};