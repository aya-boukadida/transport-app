require('dotenv').config();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const https = require('https');
const path = require('path');
const { Pool } = require('pg');

const app = express();

// Allow LAN origins cleanly (browsers, phones, tablets, dev servers)
app.use(cors({
  origin: true,
  credentials: true,
}));

// Raised limit for payloads (e.g., photos/reports over LAN)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

pool.on('error', (err) => {
  console.error('Erreur inattendue du pool PostgreSQL :', err.message);
});

// Test 1 : le serveur d'application repond (sans base de donnees)
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    serveur: 'application',
    heure: new Date().toISOString(),
  });
});

// Test 2 : le serveur d'application atteint la base de donnees
app.get('/db-check', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT NOW() AS heure, current_database() AS base, inet_server_addr() AS ip_base'
    );
    res.json({ status: 'ok', ...result.rows[0] });
  } catch (err) {
    console.error('Erreur base de donnees :', err.message);
    res.status(500).json({ status: 'erreur', message: err.message });
  }
});

// Test 3 : lecture de vraies donnees (apres seed.sql)
app.get('/stations', async (req, res) => {
  try {
    const result = await pool.query('SELECT id, nom, ville FROM stations ORDER BY nom');
    res.json(result.rows);
  } catch (err) {
    console.error('Erreur base de donnees :', err.message);
    res.status(500).json({ status: 'erreur', message: err.message });
  }
});

// Routes d'authentification et profil
app.use('/auth', require('./auth')(pool));
app.use('/auth', require('./profil')(pool));

// Routes metier transport & reservations
app.use('/vehicules', require('./vehicules')(pool));
app.use('/lignes', require('./lignes')(pool));
app.use('/horaires', require('./horaires')(pool));
app.use('/reservations', require('./reservations')(pool));
app.use('/billets', require('./billets')(pool));
app.use('/paiements', require('./paiements')(pool));
app.use('/positions', require('./positions')(pool));
app.use('/chauffeur', require('./chauffeur')(pool));
app.use('/mecanicien', require('./mecanicien')(pool));

// Routes administration & rapports
app.use('/admin', require('./admin')(pool));
app.use('/admin', require('./admin-stats')(pool));
app.use('/admin', require('./admin-gestion')(pool));
app.use('/admin', require('./admin-personnel')(pool));
app.use('/rapports', require('./rapports')(pool));

// Reponse JSON propre pour les routes inexistantes
app.use((req, res) => {
  res.status(404).json({
    status: 'erreur',
    message: `Route introuvable : ${req.method} ${req.originalUrl}`,
  });
});

// Gestionnaire d'erreurs global (ex: JSON mal forme, payload trop grand)
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({
      status: 'erreur',
      message: 'Charge utile trop volumineuse (max 10 Mo)',
    });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      status: 'erreur',
      message: 'JSON invalide dans le corps de la requete',
    });
  }
  console.error('Erreur serveur :', err);
  res.status(err.status || 500).json({
    status: 'erreur',
    message: err.message || 'Erreur interne du serveur',
  });
});

const PORT = Number(process.env.PORT) || 3000;
const HTTPS_PORT = Number(process.env.HTTPS_PORT) || 3443;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`API HTTP a l'ecoute sur 0.0.0.0:${PORT}`);
});

const keyPath = path.join(__dirname, 'certs', 'key.pem');
const certPath = path.join(__dirname, 'certs', 'cert.pem');

if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
  try {
    https.createServer(
      {
        key: fs.readFileSync(keyPath),
        cert: fs.readFileSync(certPath),
      },
      app
    ).listen(HTTPS_PORT, '0.0.0.0', () => {
      console.log(`API HTTPS a l'ecoute sur 0.0.0.0:${HTTPS_PORT}`);
    });
  } catch (err) {
    console.warn('Impossible de demarrer le serveur HTTPS :', err.message);
  }
} else {
  console.warn('Certificats TLS introuvables dans certs/, serveur HTTPS ignore.');
}