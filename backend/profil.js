const express = require('express');
const autoriser = require('./middleware');

// Profil de l'utilisateur connecté (le jeton contient id et role)
module.exports = (pool) => {
  const router = express.Router();

  router.get('/me', autoriser(), async (req, res) => {
    try {
      const { rows } = await pool.query(
        'SELECT id, nom, prenom, email, telephone, role FROM utilisateurs WHERE id = $1',
        [req.user.id]
      );
      if (!rows[0]) {
        return res.status(404).json({ erreur: 'Utilisateur introuvable' });
      }
      return res.json(rows[0]);
    } catch (err) {
      console.error('Erreur GET /auth/me :', err);
      return res.status(500).json({ erreur: 'Erreur serveur' });
    }
  });

  router.patch('/me', autoriser(), async (req, res) => {
    const { nom, prenom, telephone } = req.body || {};

    try {
      const currentRes = await pool.query(
        'SELECT id, nom, prenom, email, telephone, role FROM utilisateurs WHERE id = $1',
        [req.user.id]
      );
      const current = currentRes.rows[0];
      if (!current) {
        return res.status(404).json({ erreur: 'Utilisateur introuvable' });
      }

      const nextNom = typeof nom === 'string' && nom.trim() ? nom.trim() : current.nom;
      const nextPrenom = typeof prenom === 'string' && prenom.trim() ? prenom.trim() : current.prenom;
      const nextTel =
        telephone === null
          ? null
          : typeof telephone === 'string'
            ? telephone.trim() || null
            : current.telephone;

      const { rows } = await pool.query(
        `UPDATE utilisateurs
         SET nom = $1, prenom = $2, telephone = $3
         WHERE id = $4
         RETURNING id, nom, prenom, email, telephone, role`,
        [nextNom, nextPrenom, nextTel, req.user.id]
      );

      return res.json(rows[0]);
    } catch (err) {
      console.error('Erreur PATCH /auth/me :', err);
      return res.status(500).json({ erreur: 'Erreur serveur' });
    }
  });

  return router;
};