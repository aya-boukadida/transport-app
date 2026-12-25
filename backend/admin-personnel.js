const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const autoriser = require('./middleware');

function parsePositiveId(rawId) {
  if (!/^\d+$/.test(String(rawId || '').trim())) return null;
  const num = Number(rawId);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

module.exports = (pool) => {
  const router = express.Router();
  const admin = autoriser('administrateur');
  const ROLES = ['chauffeur', 'mecanicien'];

  const erreur = (res, e) => {
    if (['22P02', '22003', '23514'].includes(e.code)) {
      return res.status(400).json({ erreur: 'Données invalides' });
    }
    console.error('Erreur /admin/personnel :', e);
    return res.status(500).json({ erreur: 'Erreur serveur' });
  };

  // Liste du personnel (chauffeurs + mecaniciens)
  router.get('/personnel', admin, async (_req, res) => {
    try {
      const r = await pool.query(
        `SELECT u.id, u.nom, u.prenom, u.email, u.telephone, u.role, u.numero_permis, u.date_creation,
                (SELECT string_agg(v.immatriculation, ', ')
                 FROM vehicules v
                 WHERE v.chauffeur_id = u.id) AS vehicules
         FROM utilisateurs u
         WHERE u.role = ANY($1)
         ORDER BY u.role, u.nom, u.prenom`,
        [ROLES]
      );
      return res.json(r.rows);
    } catch (e) {
      return erreur(res, e);
    }
  });

  // Creer une personne avec un role
  router.post('/personnel', admin, async (req, res) => {
    const { nom, prenom, email, telephone, role, numero_permis, mot_de_passe } = req.body || {};
    const nomClean = typeof nom === 'string' ? nom.trim() : '';
    const prenomClean = typeof prenom === 'string' ? prenom.trim() : '';
    const emailClean = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const permisClean = typeof numero_permis === 'string' ? numero_permis.trim() : '';

    if (!nomClean || !prenomClean || !emailClean) {
      return res.status(400).json({ erreur: 'nom, prenom et email obligatoires' });
    }
    if (!/^\S+@\S+\.\S+$/.test(emailClean)) {
      return res.status(400).json({ erreur: 'email invalide' });
    }
    if (!ROLES.includes(role)) {
      return res.status(400).json({ erreur: 'role invalide' });
    }
    if (role === 'chauffeur' && !permisClean) {
      return res.status(400).json({ erreur: 'numero_permis obligatoire pour un chauffeur' });
    }
    if (mot_de_passe !== undefined && String(mot_de_passe).length < 8) {
      return res.status(400).json({ erreur: 'mot de passe: 8 caracteres minimum' });
    }

    const genere = mot_de_passe === undefined || mot_de_passe === null || mot_de_passe === '';
    const motDePasse = genere ? crypto.randomBytes(8).toString('base64url') : String(mot_de_passe);

    try {
      const hash = await bcrypt.hash(motDePasse, 10);
      const r = await pool.query(
        `INSERT INTO utilisateurs (nom, prenom, email, mot_de_passe, telephone, role, numero_permis)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id, nom, prenom, email, telephone, role, numero_permis, date_creation`,
        [
          nomClean,
          prenomClean,
          emailClean,
          hash,
          typeof telephone === 'string' && telephone.trim() ? telephone.trim() : null,
          role,
          role === 'chauffeur' ? permisClean : null,
        ]
      );

      const payload = { ...r.rows[0] };
      if (genere) {
        payload.mot_de_passe_temporaire = motDePasse;
      }
      return res.status(201).json(payload);
    } catch (e) {
      if (e.code === '23505') {
        return res.status(409).json({ erreur: 'Email deja utilise' });
      }
      return erreur(res, e);
    }
  });

  // Modifier infos / changer de role (chauffeur <-> mecanicien)
  router.put('/personnel/:id', admin, async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ erreur: 'id invalide' });
    }

    const { nom, prenom, telephone, role, numero_permis } = req.body || {};
    if (role !== undefined && !ROLES.includes(role)) {
      return res.status(400).json({ erreur: 'role invalide' });
    }

    try {
      const existingRes = await pool.query(
        'SELECT id, role, numero_permis FROM utilisateurs WHERE id = $1 AND role = ANY($2)',
        [id, ROLES]
      );
      const existing = existingRes.rows[0];
      if (!existing) {
        return res.status(404).json({ erreur: 'Personne introuvable' });
      }

      const nextRole = role ?? existing.role;
      const nextPermis =
        nextRole === 'chauffeur'
          ? (typeof numero_permis === 'string' && numero_permis.trim()
              ? numero_permis.trim()
              : existing.numero_permis)
          : null;

      if (nextRole === 'chauffeur' && !nextPermis) {
        return res.status(400).json({ erreur: 'numero_permis obligatoire pour un chauffeur' });
      }

      const r = await pool.query(
        `UPDATE utilisateurs
         SET nom = COALESCE($1, nom),
             prenom = COALESCE($2, prenom),
             telephone = COALESCE($3, telephone),
             role = $4,
             numero_permis = $5
         WHERE id = $6 AND role = ANY($7)
         RETURNING id, nom, prenom, email, telephone, role, numero_permis`,
        [
          typeof nom === 'string' && nom.trim() ? nom.trim() : null,
          typeof prenom === 'string' && prenom.trim() ? prenom.trim() : null,
          telephone !== undefined ? (typeof telephone === 'string' && telephone.trim() ? telephone.trim() : null) : null,
          nextRole,
          nextPermis,
          id,
          ROLES,
        ]
      );

      if (!r.rowCount) {
        return res.status(404).json({ erreur: 'Personne introuvable' });
      }

      if (r.rows[0].role !== 'chauffeur') {
        await pool.query('UPDATE vehicules SET chauffeur_id = NULL WHERE chauffeur_id = $1', [id]);
      }

      return res.json(r.rows[0]);
    } catch (e) {
      return erreur(res, e);
    }
  });

  // Retirer le role: le compte redevient "passager" (on ne supprime pas la ligne)
  router.delete('/personnel/:id', admin, async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ erreur: 'id invalide' });
    }

    try {
      const r = await pool.query(
        `UPDATE utilisateurs
         SET role = 'passager', numero_permis = NULL
         WHERE id = $1 AND role = ANY($2)`,
        [id, ROLES]
      );
      if (!r.rowCount) {
        return res.status(404).json({ erreur: 'Personne introuvable' });
      }

      await pool.query('UPDATE vehicules SET chauffeur_id = NULL WHERE chauffeur_id = $1', [id]);
      return res.status(204).end();
    } catch (e) {
      return erreur(res, e);
    }
  });

  // L'admin declare un vehicule en panne ou de nouveau actif
  router.put('/vehicules/:id/statut', admin, async (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ erreur: 'id invalide' });
    }

    const { statut } = req.body || {};
    if (!['actif', 'en_panne'].includes(statut)) {
      return res.status(400).json({ erreur: 'statut invalide' });
    }

    const enService = statut === 'en_panne' ? false : null; // un vehicule en panne n'est plus en service

    try {
      const r = await pool.query(
        `UPDATE vehicules
         SET statut = $1, en_service = COALESCE($3, en_service)
         WHERE id = $2
         RETURNING id, immatriculation, type, numero, capacite, statut`,
        [statut, id, enService]
      );
      if (!r.rowCount) {
        return res.status(404).json({ erreur: 'Vehicule introuvable' });
      }
      return res.json(r.rows[0]);
    } catch (e) {
      return erreur(res, e);
    }
  });

  return router;
};