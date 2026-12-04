const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config');
const { query } = require('../db');

/** Équivalent de get_admin() côté FastAPI : vérifie le Bearer JWT et charge l'utilisateur admin. */
async function requireAdmin(req, res, next) {
  const auth = req.headers['authorization'] || '';
  if (!auth.startsWith('Bearer ')) {
    return res.status(401).json({ detail: 'Non authentifié' });
  }
  let payload;
  try {
    payload = jwt.verify(auth.slice(7), config.jwtSecret, { algorithms: ['HS256'] });
  } catch (e) {
    if (e.name === 'TokenExpiredError') {
      return res.status(401).json({ detail: 'Session expirée' });
    }
    return res.status(401).json({ detail: 'Jeton invalide' });
  }
  // Seul un jeton de session complet (mot de passe + code email validés) donne accès.
  if (payload.type !== 'access') {
    return res.status(401).json({ detail: 'Jeton invalide' });
  }
  const rows = await query(
    'SELECT email, name, role FROM users WHERE email = ? AND role = ? LIMIT 1',
    [payload.sub, 'admin']
  );
  if (!rows.length) {
    return res.status(401).json({ detail: 'Utilisateur introuvable' });
  }
  req.admin = rows[0];
  next();
}

function createToken(email) {
  return jwt.sign({ sub: email, type: 'access' }, config.jwtSecret, {
    algorithm: 'HS256',
    expiresIn: '12h',
  });
}

/** Équivalent de _bearer_ok() : compare un secret en temps constant. */
function bearerOk(req, secret) {
  const auth = req.headers['authorization'] || '';
  if (!auth.startsWith('Bearer ') || !secret) return false;
  const given = Buffer.from(auth.slice(7));
  const expected = Buffer.from(secret);
  if (given.length !== expected.length) return false;
  return crypto.timingSafeEqual(given, expected);
}

module.exports = { requireAdmin, createToken, bearerOk };
