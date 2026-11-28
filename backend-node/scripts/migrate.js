// Crée les tables si elles n'existent pas encore (idempotent — exécutable à
// chaque déploiement sans risque). Lit backend/schema.sql et exécute chaque
// instruction CREATE TABLE séparément (mysql2 ne supporte pas nativement le
// multi-statement par défaut).
const fs = require('fs');
const path = require('path');
const { pool } = require('../src/db');

async function migrate() {
  const raw = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
  // Retire les lignes de commentaire AVANT de découper par ';', sinon un commentaire
  // placé juste au-dessus d'un CREATE TABLE fait rejeter tout le bloc (le filtre
  // `startsWith('--')` s'appliquant alors au commentaire, pas à l'instruction SQL).
  const withoutComments = raw
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');
  const statements = withoutComments
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  for (const stmt of statements) {
    await pool.query(stmt);
  }
  console.log(`Migration terminée : ${statements.length} instructions exécutées.`);
}

if (require.main === module) {
  migrate()
    .then(() => process.exit(0))
    .catch((e) => {
      console.error('Échec de la migration', e);
      process.exit(1);
    });
}

module.exports = { migrate };
