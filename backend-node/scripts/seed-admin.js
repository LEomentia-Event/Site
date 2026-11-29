// Crée (ou met à jour le mot de passe de) l'utilisateur admin à partir de
// ADMIN_EMAIL / ADMIN_PASSWORD (.env). Appelé automatiquement au démarrage du
// serveur (équivalent du seed_admin() exécuté au "startup" FastAPI).
const bcrypt = require('bcryptjs');
const { randomUUID: uuidv4 } = require('crypto');
const config = require('../src/config');
const { query } = require('../src/db');

async function seedAdmin() {
  if (!config.adminEmail || !config.adminPassword) {
    console.warn('ADMIN_EMAIL/ADMIN_PASSWORD non définis — création du compte admin ignorée.');
    return;
  }
  const email = config.adminEmail;
  const rows = await query('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
  if (!rows.length) {
    const hash = await bcrypt.hash(config.adminPassword, 10);
    await query('INSERT INTO users (id, email, password_hash, name, role) VALUES (?, ?, ?, ?, ?)', [
      uuidv4(),
      email,
      hash,
      'Virginie',
      'admin',
    ]);
    console.log(`Compte admin créé : ${email}`);
    return;
  }
  const matches = await bcrypt.compare(config.adminPassword, rows[0].password_hash);
  if (!matches) {
    const hash = await bcrypt.hash(config.adminPassword, 10);
    await query('UPDATE users SET password_hash = ? WHERE email = ?', [hash, email]);
    console.log(`Mot de passe admin resynchronisé pour : ${email}`);
  }
}

if (require.main === module) {
  seedAdmin()
    .then(() => process.exit(0))
    .catch((e) => {
      console.error(e);
      process.exit(1);
    });
}

module.exports = { seedAdmin };
