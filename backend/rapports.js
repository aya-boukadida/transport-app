const express = require('express');
const autoriser = require('./middleware');

function parsePositiveId(rawId) {
  if (!/^\d+$/.test(String(rawId || '').trim())) return null;
  const num = Number(rawId);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function extraireLignes(parametres) {
  if (!parametres) return [];
  let parsed = parametres;
  if (typeof parametres === 'string') {
    try {
      parsed = JSON.parse(parametres);
    } catch {
      return [];
    }
  }
  return Array.isArray(parsed?.lignes) ? parsed.lignes : [];
}

module.exports = (pool) => {
  const router = express.Router();
  router.use(autoriser('administrateur'));

  const gererErreur = (res, err) => {
    if (['22P02', '22003'].includes(err.code)) {
      return res.status(400).json({ erreur: 'Données invalides' });
    }
    console.error('Erreur /rapports :', err);
    return res.status(500).json({ erreur: 'Erreur serveur' });
  };

  const lireRapport = async (id) => {
    const { rows } = await pool.query('SELECT * FROM rapports WHERE id = $1', [id]);
    return rows[0] || null;
  };

  // Générer et enregistrer le rapport des réservations d'un mois
  router.post('/', async (req, res) => {
    const periode = typeof req.body?.periode === 'string' ? req.body.periode.trim() : '';
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periode)) {
      return res.status(400).json({ erreur: 'periode au format AAAA-MM requise' });
    }

    try {
      const { rows: lignes } = await pool.query(
        `SELECT l.code,
                COUNT(*) FILTER (WHERE r.statut = 'confirmee')::int AS confirmees,
                COUNT(*) FILTER (WHERE r.statut = 'annulee')::int AS annulees
         FROM reservations r
         JOIN horaires h ON h.id = r.horaire_id
         JOIN lignes l ON l.id = h.ligne_id
         WHERE to_char(r.date_reservation AT TIME ZONE 'Africa/Tunis', 'YYYY-MM') = $1
         GROUP BY l.code
         ORDER BY l.code`,
        [periode]
      );

      const { rows } = await pool.query(
        `INSERT INTO rapports (administrateur_id, type, periode, parametres)
         VALUES ($1, 'reservations', $2, $3::jsonb)
         RETURNING *`,
        [req.user.id, periode, JSON.stringify({ lignes })]
      );

      return res.status(201).json(rows[0]);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  router.get('/', async (_req, res) => {
    try {
      const { rows } = await pool.query(
        `SELECT id, type, periode, date_generation
         FROM rapports
         ORDER BY date_generation DESC`
      );
      return res.json(rows);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  router.get('/:id', async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ erreur: 'Identifiant de rapport invalide' });
    }

    try {
      const rapport = await lireRapport(id);
      if (!rapport) {
        return res.status(404).json({ erreur: 'Rapport introuvable' });
      }
      return res.json(rapport);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  // Exporter un rapport en CSV
  router.get('/:id/export', async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ erreur: 'Identifiant de rapport invalide' });
    }

    try {
      const rapport = await lireRapport(id);
      if (!rapport) {
        return res.status(404).json({ erreur: 'Rapport introuvable' });
      }

      const lignes = extraireLignes(rapport.parametres);
      const csv = ['sep=;', 'ligne;confirmees;annulees']
        .concat(
          lignes.map((l) => {
            const confirmees = Number.isFinite(Number(l.confirmees)) ? Number(l.confirmees) : 0;
            const annulees = Number.isFinite(Number(l.annulees)) ? Number(l.annulees) : 0;
            return `${escapeCsvCell(l.code)};${confirmees};${annulees}`;
          })
        )
        .join('\r\n');

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      return res.attachment(`rapport-${rapport.periode}.csv`).send(csv);
    } catch (err) {
      return gererErreur(res, err);
    }
  });

  return router;
};