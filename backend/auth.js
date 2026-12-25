const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// Max 5 échecs par (IP + email), puis blocage de 15 minutes
const MAX_ESSAIS = 5;
const DUREE_BLOCAGE = 15 * 60 * 1000;
const essais = new Map();

function normalizeIp(ip = '') {
  return String(ip).replace(/^::ffff:/, '');
}

const limiter = (req, res, next) => {
  const maintenant = Date.now();
  for (const [cle, suivi] of essais.entries()) {
    if (suivi.fin <= maintenant) {
      essais.delete(cle);
    }
  }

  const ip = normalizeIp(req.ip);
  const email = String(req.body?.email || '').trim().toLowerCase();
  const cle = `${ip}|${email}`;
  const suivi = essais.get(cle);

  if (suivi && suivi.bloqueeJusqua && suivi.bloqueeJusqua > maintenant) {
    const secondesRestantes = Math.ceil((suivi.bloqueeJusqua - maintenant) / 1000);
    return res.status(429).json({
      erreur: 'Trop de tentatives, réessayez dans 15 minutes',
      retry_after_seconds: secondesRestantes,
    });
  }

  res.on('finish', () => {
    const finCourante = Date.now();
    if (res.statusCode === 200) {
      essais.delete(cle);
      return;
    }
    if (res.statusCode === 401) {
      const actuel = essais.get(cle) || { echecs: 0, bloqueeJusqua: null, fin: finCourante + DUREE_BLOCAGE };
      actuel.echecs += 1;
      actuel.fin = finCourante + DUREE_BLOCAGE;
      if (actuel.echecs >= MAX_ESSAIS) {
        actuel.bloqueeJusqua = finCourante + DUREE_BLOCAGE;
        actuel.fin = actuel.bloqueeJusqua;
      }
      essais.set(cle, actuel);
    }
  });

  next();
};

module.exports = (pool) => {
  const router = express.Router();

  // Inscription : le rôle est toujours "passager" par défaut côté base
  router.post('/register', async (req, res) => {
    const { nom, prenom, email, mot_de_passe, telephone } = req.body || {};
    const nomClean = typeof nom === 'string' ? nom.trim() : '';
    const prenomClean = typeof prenom === 'string' ? prenom.trim() : '';
    const emailClean = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const telClean = typeof telephone === 'string' && telephone.trim() ? telephone.trim() : null;

    if (
      !nomClean ||
      !prenomClean ||
      !emailClean ||
      !emailClean.includes('@') ||
      typeof mot_de_passe !== 'string' ||
      mot_de_passe.length < 8
    ) {
      return res.status(400).json({
        erreur: 'nom, prenom, email valide et mot_de_passe (8 caractères min.) requis',
      });
    }

    try {
      const hash = await bcrypt.hash(mot_de_passe, 10);
      const { rows } = await pool.query(
        `INSERT INTO utilisateurs (nom, prenom, email, mot_de_passe, telephone)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, nom, prenom, email, telephone, role`,
        [nomClean, prenomClean, emailClean, hash, telClean]
      );
      return res.status(201).json(rows[0]);
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ erreur: 'Email déjà utilisé' });
      }
      console.error('Erreur /auth/register :', err);
      return res.status(500).json({ erreur: 'Erreur serveur' });
    }
  });

  // Connexion : retourne un jeton JWT
  router.post('/login', limiter, async (req, res) => {
    const { email, mot_de_passe } = req.body || {};
    const emailClean = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!emailClean || typeof mot_de_passe !== 'string' || !mot_de_passe) {
      return res.status(400).json({ erreur: 'email et mot_de_passe requis' });
    }

    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET manquant dans la configuration');
      return res.status(500).json({ erreur: 'Configuration JWT manquante sur le serveur' });
    }

    try {
      const { rows } = await pool.query(
        `SELECT id, nom, prenom, email, telephone, mot_de_passe, role
         FROM utilisateurs
         WHERE email = $1`,
        [emailClean]
      );
      const user = rows[0];
      if (!user || !(await bcrypt.compare(mot_de_passe, user.mot_de_passe))) {
        return res.status(401).json({ erreur: 'Email ou mot de passe incorrect' });
      }

      const token = jwt.sign(
        { id: user.id, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '2h' }
      );

      return res.json({
        token,
        role: user.role,
        utilisateur: {
          id: user.id,
          nom: user.nom,
          prenom: user.prenom,
          email: user.email,
          telephone: user.telephone,
          role: user.role,
        },
      });
    } catch (err) {
      console.error('Erreur /auth/login :', err);
      return res.status(500).json({ erreur: 'Erreur serveur' });
    }
  });

  return router;
};