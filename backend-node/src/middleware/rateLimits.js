// Limites de requêtes par adresse IP (audit de sécurité du 04/12/2026).
// L'adresse IP vient de req.ip, calculée par Express à partir du proxy
// Hostinger (app.set('trust proxy', 1) dans server.js) : un visiteur ne peut
// pas la falsifier en envoyant lui-même un en-tête X-Forwarded-For.
const rateLimit = require('express-rate-limit');

const message = (detail) => ({ detail });

// Connexion admin : 5 essais ratés par 15 minutes et par IP.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: message('Trop de tentatives. Réessayez dans 15 minutes.'),
  handler: (req, res, next, options) => {
    console.warn(`[sécurité] connexion admin bloquée pour ${req.ip}`);
    res.status(options.statusCode).json(options.message);
  },
});

// Formulaires publics (contact, rétroplanning) : 10 envois par heure et par IP.
const formLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: message('Trop de demandes envoyées. Réessayez un peu plus tard ou écrivez à contact@leomentia-event.fr.'),
});

// Relais Google Drive (photos et vidéos de la galerie) : 300 requêtes par 15 minutes et par IP.
const driveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: message('Trop de requêtes.'),
});

module.exports = { loginLimiter, formLimiter, driveLimiter };
