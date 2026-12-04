const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { formLimiter, driveLimiter } = require('./src/middleware/rateLimits');
const config = require('./src/config');
const { seedAdmin } = require('./scripts/seed-admin');

const contact = require('./src/routes/contact.routes');
const testimonials = require('./src/routes/testimonials.routes');
const blog = require('./src/routes/blog.routes');
const gallery = require('./src/routes/gallery.routes');
const drive = require('./src/routes/drive.routes');
const reviews = require('./src/routes/reviews.routes');
const { router: cron } = require('./src/routes/cron.routes');
const admin = require('./src/routes/admin.routes');
const publicRoutes = require('./src/routes/public.routes');
const guide = require('./src/routes/guide.routes');

const app = express();

// Derrière le proxy Hostinger : req.ip = adresse réelle du visiteur, donnée par
// le proxy (un en-tête X-Forwarded-For envoyé par le visiteur est ignoré).
app.set('trust proxy', 1);
app.disable('x-powered-by');

// En-têtes de sécurité. Les photos/vidéos du relais Drive sont affichées par
// leomentia-event.fr : on autorise donc leur lecture depuis un autre domaine.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// CORS : seules les pages du site peuvent appeler l'API depuis un navigateur.
// « * » dans CORS_ORIGINS n'ouvre plus l'API à tous les sites.
const DEFAULT_ORIGINS = ['https://leomentia-event.fr', 'https://www.leomentia-event.fr'];
const allowedOrigins = config.corsOrigins.filter((o) => o && o !== '*');
const corsOrigins = allowedOrigins.length ? allowedOrigins : DEFAULT_ORIGINS;
// Origine non autorisée : aucun en-tête CORS du tout (le navigateur bloque).
app.use(
  cors((req, callback) => {
    const origin = req.header('Origin');
    if (origin && corsOrigins.includes(origin)) {
      callback(null, { origin: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], credentials: true });
    } else {
      callback(null, { origin: false });
    }
  })
);
app.use(express.json({ limit: '2mb' }));

const api = express.Router();
api.get('/', (req, res) => res.json({ message: 'Léomentia Event API' }));
// Anti-spam des formulaires publics et protection du relais Drive.
api.post(['/contact', '/guide'], formLimiter);
api.use('/drive/stream', driveLimiter);
api.use(contact.router);
api.use(guide.router);
api.use(testimonials);
api.use(blog.router);
api.use(gallery);
api.use(drive);
api.use(reviews);
api.use(cron);
api.use(admin);
api.use(publicRoutes);

app.use('/api', api);

// Adresse inconnue : réponse JSON sobre (pas la page d'erreur par défaut d'Express).
app.use((req, res) => res.status(404).json({ detail: 'Introuvable' }));

// Gestionnaire d'erreurs générique — équivalent des HTTPException FastAPI non interceptées.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  // Erreur interne : message générique, le détail reste dans les journaux du serveur.
  res.status(status).json({ detail: status >= 500 ? 'Erreur serveur' : err.message || 'Erreur' });
});

async function start() {
  try {
    await seedAdmin();
  } catch (e) {
    console.error("Impossible d'initialiser le compte admin (la base est-elle migrée ? voir `npm run migrate`) :", e.message);
  }
  app.listen(config.port, () => {
    console.log(`Léomentia Event API démarrée sur le port ${config.port}`);
  });
}

start();

module.exports = app;
