// Liste les comptes ou change le mot de passe d'un compte.
//   node reset-mdp.js                          -> liste les comptes
//   node reset-mdp.js EMAIL NOUVEAU_MOT_DE_PASSE  -> change le mot de passe
// Le tunnel SSH doit etre ouvert (meme configuration que server.js).
require('dotenv').config();
const { Pool } = require('pg');

let bcrypt;
try { bcrypt = require('bcryptjs'); } catch { bcrypt = require('bcrypt'); }

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

(async () => {
  const [email, motDePasse] = process.argv.slice(2);
  try {
    if (!email) {
      const { rows } = await pool.query('SELECT id, email, role FROM utilisateurs ORDER BY id');
      console.table(rows);
      return;
    }
    if (!motDePasse) {
      console.log('Indiquez aussi le nouveau mot de passe.');
      return;
    }
    const hash = await bcrypt.hash(motDePasse, 10);
    const { rowCount } = await pool.query(
      'UPDATE utilisateurs SET mot_de_passe = $1 WHERE LOWER(email) = LOWER($2)',
      [hash, email]
    );
    console.log(rowCount ? `Mot de passe changé pour ${email}` : `Aucun compte avec l'email ${email}`);
  } catch (err) {
    console.error('Erreur :', err.message || err.code);
  } finally {
    await pool.end();
  }
})();
