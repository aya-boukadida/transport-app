// admin-gestion.js : the admin routes the front end calls
//   GET/POST /admin/lignes      PUT /admin/lignes/:id
//   GET/POST /admin/vehicules   PUT /admin/vehicules/:id
//   GET/POST /admin/horaires    PUT /admin/horaires/:id
const express = require('express');
const autoriser = require('./middleware');

const TYPES = ['train', 'bus', 'louage'];

module.exports = (pool) => {
  const router = express.Router();
  const admin = autoriser('administrateur'); // per route, so /admin/horaires/:id/passagers (admin.js) is not affected

  const bad = (res, msg = 'Données invalides') => res.status(400).json({ erreur: msg });
  const fail = (res, err) => {
    if (['22P02', '22003', '23503', '23514'].includes(err.code)) return bad(res);
    if (err.code === '23505') return res.status(409).json({ erreur: 'Valeur déjà utilisée' });
    console.error('Erreur /admin (gestion) :', err);
    return res.status(500).json({ erreur: 'Erreur serveur' });
  };
  const idOf = (req) => {
    if (!/^\d+$/.test(String(req.params.id || '').trim())) return null;
    const id = Number(req.params.id);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  };

  /* ---------------- Lignes ---------------- */

  const ligneOut = (r) => ({
    id: r.id,
    code: r.code,
    station_depart_id: r.station_depart_id,
    station_arrivee_id: r.station_arrivee_id,
    type: r.type,
    tarif: r.tarif,
  });

  function ligneInput(b = {}) {
    const code = String(b.code ?? '').trim().toUpperCase();
    const tarifNum = Number(b.tarif);
    const dep = Number(b.station_depart_id);
    const arr = Number(b.station_arrivee_id);
    if (!code || code.length > 30) return null;
    if (!TYPES.includes(b.type)) return null;
    if (!Number.isFinite(tarifNum) || tarifNum < 0 || tarifNum >= 100000) return null;
    if (!Number.isInteger(dep) || !Number.isInteger(arr) || dep === arr) return null;
    return { code, type: b.type, tarif: tarifNum.toFixed(3), dep, arr };
  }

  router.get('/lignes', admin, async (_req, res) => {
    try {
      const { rows } = await pool.query(
        'SELECT id, code, type, station_depart_id, station_arrivee_id, tarif FROM lignes ORDER BY code'
      );
      return res.json(rows.map(ligneOut));
    } catch (err) {
      return fail(res, err);
    }
  });

  router.post('/lignes', admin, async (req, res) => {
    const v = ligneInput(req.body);
    if (!v) return bad(res);
    try {
      const { rows } = await pool.query(
        `INSERT INTO lignes (code, type, station_depart_id, station_arrivee_id, tarif)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, code, type, station_depart_id, station_arrivee_id, tarif`,
        [v.code, v.type, v.dep, v.arr, v.tarif]
      );
      return res.status(201).json(ligneOut(rows[0]));
    } catch (err) {
      return fail(res, err);
    }
  });

  router.put('/lignes/:id', admin, async (req, res) => {
    const id = idOf(req);
    const v = ligneInput(req.body);
    if (!id || !v) return bad(res);
    try {
      const { rows } = await pool.query(
        `UPDATE lignes
         SET code = $1, type = $2, station_depart_id = $3, station_arrivee_id = $4, tarif = $5
         WHERE id = $6
         RETURNING id, code, type, station_depart_id, station_arrivee_id, tarif`,
        [v.code, v.type, v.dep, v.arr, v.tarif, id]
      );
      if (!rows[0]) return res.status(404).json({ erreur: 'Ligne introuvable' });
      return res.json(ligneOut(rows[0]));
    } catch (err) {
      return fail(res, err);
    }
  });

  /* ---------------- Véhicules ---------------- */

  const vehiculeOut = (r) => ({
    id: r.id,
    immatriculation: r.immatriculation,
    type: r.type,
    capacite: r.capacite,
    actif: r.statut === 'actif',
  });

  function vehiculeInput(b = {}) {
    const immatriculation = String(b.immatriculation ?? '').trim().toUpperCase();
    const capacite = Number(b.capacite);
    if (!immatriculation || immatriculation.length > 30) return null;
    if (!TYPES.includes(b.type)) return null;
    if (!Number.isInteger(capacite) || capacite < 1 || capacite > 1000) return null;
    if (typeof b.actif !== 'boolean') return null;
    return { immatriculation, type: b.type, capacite, actif: b.actif };
  }

  router.get('/vehicules', admin, async (_req, res) => {
    try {
      const { rows } = await pool.query(
        'SELECT id, immatriculation, type, capacite, statut FROM vehicules ORDER BY immatriculation'
      );
      return res.json(rows.map(vehiculeOut));
    } catch (err) {
      return fail(res, err);
    }
  });

  router.post('/vehicules', admin, async (req, res) => {
    const v = vehiculeInput(req.body);
    if (!v) return bad(res);
    try {
      const { rows } = await pool.query(
        `INSERT INTO vehicules (immatriculation, type, capacite, statut)
         VALUES ($1, $2, $3, $4)
         RETURNING id, immatriculation, type, capacite, statut`,
        [v.immatriculation, v.type, v.capacite, v.actif ? 'actif' : 'hors_service']
      );
      return res.status(201).json(vehiculeOut(rows[0]));
    } catch (err) {
      return fail(res, err);
    }
  });

  router.put('/vehicules/:id', admin, async (req, res) => {
    const id = idOf(req);
    const v = vehiculeInput(req.body);
    if (!id || !v) return bad(res);
    try {
      // Inactive stays as it is (maintenance or hors_service); active is always 'actif'.
      const { rows } = await pool.query(
        `UPDATE vehicules
         SET immatriculation = $1,
             type = $2,
             capacite = $3,
             statut = CASE
               WHEN $4::boolean THEN 'actif'
               WHEN statut = 'actif' THEN 'hors_service'
               ELSE statut
             END
         WHERE id = $5
         RETURNING id, immatriculation, type, capacite, statut`,
        [v.immatriculation, v.type, v.capacite, v.actif, id]
      );
      if (!rows[0]) return res.status(404).json({ erreur: 'Véhicule introuvable' });
      return res.json(vehiculeOut(rows[0]));
    } catch (err) {
      return fail(res, err);
    }
  });

  /* ---------------- Horaires ---------------- */

  const HORAIRE_SELECT = `
    SELECT h.id, h.ligne_id, h.vehicule_id, h.date_depart, h.date_arrivee, h.places_libres, h.statut,
           l.code AS ligne, l.type, l.tarif, sd.nom AS depart, sa.nom AS arrivee
    FROM horaires h
    JOIN lignes l    ON l.id  = h.ligne_id
    JOIN stations sd ON sd.id = l.station_depart_id
    JOIN stations sa ON sa.id = l.station_arrivee_id
  `;

  function horaireInput(b = {}) {
    const ligne_id = Number(b.ligne_id);
    const vehicule_id = Number(b.vehicule_id);
    const depart = new Date(b.date_depart);
    const arrivee = new Date(b.date_arrivee);
    if (!Number.isInteger(ligne_id) || !Number.isInteger(vehicule_id)) return null;
    if (Number.isNaN(depart.getTime()) || Number.isNaN(arrivee.getTime())) return null;
    if (depart.getTime() <= Date.now() - 60 * 1000) return null; // allow small clock skew
    if (arrivee.getTime() <= depart.getTime()) return null;
    return { ligne_id, vehicule_id, depart: depart.toISOString(), arrivee: arrivee.toISOString() };
  }

  // The vehicle must be active and of the same type as the line. Returns its capacity, or null.
  async function capaciteOk(ligne_id, vehicule_id) {
    const { rows } = await pool.query(
      `SELECT v.capacite
       FROM vehicules v, lignes l
       WHERE v.id = $1 AND l.id = $2 AND v.statut = 'actif' AND v.type = l.type`,
      [vehicule_id, ligne_id]
    );
    return rows[0] ? rows[0].capacite : null;
  }

  router.get('/horaires', admin, async (_req, res) => {
    try {
      const { rows } = await pool.query(
        `${HORAIRE_SELECT} WHERE h.date_depart > NOW() ORDER BY h.date_depart`
      );
      return res.json(rows);
    } catch (err) {
      return fail(res, err);
    }
  });

  router.post('/horaires', admin, async (req, res) => {
    const v = horaireInput(req.body);
    if (!v) return bad(res);
    try {
      const capacite = await capaciteOk(v.ligne_id, v.vehicule_id);
      if (capacite === null) return bad(res);
      const ins = await pool.query(
        `INSERT INTO horaires (ligne_id, vehicule_id, date_depart, date_arrivee, places_libres, statut)
         VALUES ($1, $2, $3, $4, $5, 'planifie')
         RETURNING id`,
        [v.ligne_id, v.vehicule_id, v.depart, v.arrivee, capacite]
      );
      const { rows } = await pool.query(`${HORAIRE_SELECT} WHERE h.id = $1`, [ins.rows[0].id]);
      return res.status(201).json(rows[0]);
    } catch (err) {
      return fail(res, err);
    }
  });

  router.put('/horaires/:id', admin, async (req, res) => {
    const id = idOf(req);
    const v = horaireInput(req.body);
    if (!id || !v) return bad(res);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const cur = await client.query('SELECT date_depart FROM horaires WHERE id = $1 FOR UPDATE', [id]);
      if (!cur.rows[0]) {
        await client.query('ROLLBACK');
        return res.status(404).json({ erreur: 'Trajet introuvable' });
      }
      if (new Date(cur.rows[0].date_depart).getTime() <= Date.now()) {
        await client.query('ROLLBACK');
        return res.status(409).json({ erreur: 'Trajet déjà parti' });
      }
      const cap = await client.query(
        `SELECT v.capacite
         FROM vehicules v, lignes l
         WHERE v.id = $1 AND l.id = $2 AND v.statut = 'actif' AND v.type = l.type`,
        [v.vehicule_id, v.ligne_id]
      );
      if (!cap.rows[0]) {
        await client.query('ROLLBACK');
        return bad(res);
      }
      const prises = await client.query(
        `SELECT COUNT(*)::int AS n
         FROM reservations
         WHERE horaire_id = $1 AND statut = 'confirmee'`,
        [id]
      );
      const libres = cap.rows[0].capacite - prises.rows[0].n;
      if (libres < 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({ erreur: 'Véhicule trop petit' });
      }
      await client.query(
        `UPDATE horaires
         SET ligne_id = $1, vehicule_id = $2, date_depart = $3, date_arrivee = $4, places_libres = $5
         WHERE id = $6`,
        [v.ligne_id, v.vehicule_id, v.depart, v.arrivee, libres, id]
      );
      await client.query('COMMIT');
      const { rows } = await pool.query(`${HORAIRE_SELECT} WHERE h.id = $1`, [id]);
      return res.json(rows[0]);
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      return fail(res, err);
    } finally {
      client.release();
    }
  });

  return router;
};