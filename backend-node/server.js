const express = require('express');
const cors = require('cors');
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

app.use(
  cors({
    origin: config.corsOrigins.includes('*') ? true : config.corsOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

const api = express.Router();
api.get('/', (req, res) => res.json({ message: 'Léomentia Event API' }));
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

// Gestionnaire d'erreurs générique — équivalent des HTTPException FastAPI non interceptées.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ detail: err.message || 'Erreur serveur' });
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
