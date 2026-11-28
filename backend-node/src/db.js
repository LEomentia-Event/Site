const mysql = require('mysql2/promise');
const config = require('./config');

const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true, // on gère nous-mêmes les dates en ISO string, comme côté Mongo d'origine
});

/** Exécute une requête et renvoie directement les lignes. */
async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

/** Lit une valeur JSON stockée dans la table `settings` (clé/valeur générique). */
async function getSetting(key) {
  const rows = await query('SELECT value FROM settings WHERE `key` = ? LIMIT 1', [key]);
  if (!rows.length) return null;
  const v = rows[0].value;
  return typeof v === 'string' ? JSON.parse(v) : v;
}

async function setSetting(key, value) {
  await query(
    'INSERT INTO settings (`key`, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)',
    [key, JSON.stringify(value)]
  );
}

/** mysql2 renvoie les colonnes JSON déjà parsées la plupart du temps, mais on
 * normalise ici au cas où (driver/version différents). */
function parseJsonField(v, fallback) {
  if (v === null || v === undefined) return fallback;
  if (typeof v !== 'string') return v;
  try {
    return JSON.parse(v);
  } catch {
    return fallback;
  }
}

module.exports = { pool, query, getSetting, setSetting, parseJsonField };
