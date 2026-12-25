const express = require('express');
const crypto = require('crypto');
const QRCode = require('qrcode');
const autoriser = require('./middleware');

function getHmacSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET manquant dans la configuration');
  }
  return process.env.JWT_SECRET;
}

// Contenu du QR : réservation, trajet, place et signature
const creerCode = (r) => {
  const donnees = `RES${r.id}.HOR${r.horaire_id}.PL${r.numero_place}`;
  const signature = crypto
    .createHmac('sha256', getHmacSecret())
    .update(`billet:${donnees}`)
    .digest('hex')
    .slice(0, 24);
  return `${donnees}.${signature}`;
};

function signaturesEgales(attendu, recu) {
  if (typeof attendu !== 'string' || typeof recu !== 'string') return false;
  const bufA = Buffer.from(attendu, 'utf8');
  const bufB = Buffer.from(recu, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function parsePositiveId(rawId) {
  if (!/^\d+$/.test(String(rawId || '').trim())) return null;
  const num = Number(rawId);
  return Number.isSafeInteger(num) && num > 0 ? num : null;
}

module.exports = (pool) => {
  const router = express.Router();

  const erreurServeur = (res, err) => {
    if (err.message === 'JWT_SECRET manquant dans la configuration') {
      console.error(err.message);
      return res.status(500).json({ erreur: 'Configuration serveur manquante' });
    }
    if (['22P02', '22003'].includes(err.code)) {
      return res.status(400).json({ erreur: 'Données invalides' });
    }
    console.error('Erreur /billets :', err);
    return res.status(500).json({ erreur: 'Erreur serveur' });
  };

  // Le chauffeur scanne le billet
  router.post('/scan', autoriser('chauffeur'), async (req, res) => {
    const rawCode = req.body?.code;
    if (typeof rawCode !== 'string' || !rawCode.trim()) {
      return res.status(400).json({ erreur: 'code requis' });
    }
    const code = rawCode.trim();

    try {
      const { rows } = await pool.query(
        `SELECT b.id AS billet_id, b.utilise,
                r.id, r.horaire_id, r.numero_place, r.statut,
                h.statut AS statut_horaire, u.nom, u.prenom
         FROM billets b
         JOIN reservations r ON r.id = b.reservation_id
         JOIN horaires h ON h.id = r.horaire_id
         JOIN utilisateurs u ON u.id = r.utilisateur_id
         WHERE b.code_qr = $1`,
        [code]
      );

      const b = rows[0];
      const codeAttendu = b ? creerCode(b) : null;

      // Un ancien QR (place ou trajet modifié) n'est plus accepté
      if (!b || !signaturesEgales(codeAttendu, code)) {
        return res.status(404).json({ erreur: 'Billet invalide' });
      }

      if (b.statut !== 'confirmee' || ['annule', 'termine'].includes(b.statut_horaire)) {
        return res.status(409).json({ erreur: 'Réservation ou trajet non valable' });
      }

      const maj = await pool.query(
        `UPDATE billets
         SET utilise = true, date_scan = NOW(), scanne_par = $1
         WHERE id = $2 AND utilise = false
         RETURNING date_scan`,
        [req.user.id, b.billet_id]
      );

      if (!maj.rows[0]) {
        return res.status(409).json({ erreur: 'Billet déjà utilisé' });
      }

      return res.json({
        valide: true,
        passager: `${b.prenom} ${b.nom}`,
        horaire_id: b.horaire_id,
        numero_place: b.numero_place,
        date_scan: maj.rows[0].date_scan,
      });
    } catch (err) {
      return erreurServeur(res, err);
    }
  });

  // Le passager obtient le QR de sa réservation
  router.get('/:reservationId', autoriser('passager'), async (req, res) => {
    const reservationId = parsePositiveId(req.params.reservationId);
    if (!reservationId) {
      return res.status(400).json({ erreur: 'Identifiant de réservation invalide' });
    }

    try {
      const { rows } = await pool.query(
        `SELECT id, horaire_id, numero_place
         FROM reservations
         WHERE id = $1 AND utilisateur_id = $2 AND statut = 'confirmee'`,
        [reservationId, req.user.id]
      );

      if (!rows[0]) {
        return res.status(404).json({ erreur: 'Réservation confirmée introuvable' });
      }

      const code = creerCode(rows[0]);

      await pool.query(
        `INSERT INTO billets (reservation_id, code_qr)
         VALUES ($1, $2)
         ON CONFLICT (reservation_id) DO UPDATE
           SET code_qr = EXCLUDED.code_qr
         WHERE billets.utilise = false`,
        [rows[0].id, code]
      );

      const billetRes = await pool.query(
        'SELECT reservation_id, code_qr, utilise FROM billets WHERE reservation_id = $1',
        [rows[0].id]
      );
      const billet = billetRes.rows[0];
      if (!billet) {
        return res.status(404).json({ erreur: 'Billet introuvable' });
      }

      return res.json({
        ...billet,
        image: await QRCode.toDataURL(billet.code_qr),
      });
    } catch (err) {
      return erreurServeur(res, err);
    }
  });

  return router;
};