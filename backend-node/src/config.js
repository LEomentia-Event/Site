require('dotenv').config();

function required(name, fallback) {
  const v = process.env[name];
  if (v === undefined || v === '') {
    if (fallback !== undefined) return fallback;
    // On ne jette pas d'erreur au chargement du module (certaines routes,
    // ex. Drive/Places, sont simplement désactivées si leur clé manque) —
    // chaque service vérifie lui-même ce dont il a besoin.
    return '';
  }
  return v;
}

module.exports = {
  port: parseInt(process.env.PORT || '8080', 10),

  db: {
    host: required('DB_HOST', 'localhost'),
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: required('DB_USER'),
    password: required('DB_PASSWORD'),
    database: required('DB_NAME'),
  },

  siteUrl: required('SITE_URL', 'https://leomentia-event.fr').replace(/\/$/, ''),
  // Adresse publique de l'API (lien de désinscription en un clic des emails).
  apiPublicUrl: required('API_PUBLIC_URL', 'https://cosmic-midnightblue-ibis-15.hostingersite.com').replace(/\/$/, ''),
  corsOrigins: required('CORS_ORIGINS', '*').split(',').map((s) => s.trim()),

  jwtSecret: required('JWT_SECRET'),
  adminEmail: required('ADMIN_EMAIL').toLowerCase(),
  adminPassword: required('ADMIN_PASSWORD'),

  brevo: {
    apiKey: required('BREVO_API_KEY'),
    senderEmail: required('BREVO_SENDER_EMAIL'),
    senderName: required('BREVO_SENDER_NAME', 'Léomentia Event'),
    apiUrl: 'https://api.brevo.com/v3/smtp/email',
  },
  recipientEmail: required('RECIPIENT_EMAIL', 'contact@leomentia-event.fr'),
  instagramUrl: required('INSTAGRAM_URL', 'https://www.instagram.com/leomentia.event/'),

  reminderDelayHours: 48,
  questionnaireUrl: required(
    'QUESTIONNAIRE_URL',
    'https://docs.google.com/forms/d/e/1FAIpQLSeaox4gND8DxI5fViMA8T4cwXs4B5sm90qhyJcynr-65fJeDg/viewform'
  ),
  webhookCronSecret: required('WEBHOOK_CRON_SECRET'),
  formWebhookSecret: required('FORM_WEBHOOK_SECRET'),

  drive: {
    apiKey: required('GOOGLE_DRIVE_API_KEY'),
    rootFolderId: required('GOOGLE_DRIVE_ROOT_FOLDER_ID'),
    excludeFolders: required('GALLERY_EXCLUDE_FOLDERS', 'Vidéos sur le site')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
    cacheTtlMs: 5 * 60 * 1000,
    filesUrl: 'https://www.googleapis.com/drive/v3/files',
  },

  places: {
    apiKey: required('GOOGLE_PLACES_API_KEY'),
    placeId: required('GOOGLE_PLACE_ID'),
    query: required('GOOGLE_PLACE_QUERY', 'Léomentia Event'),
    searchUrl: 'https://places.googleapis.com/v1/places:searchText',
    detailsUrl: 'https://places.googleapis.com/v1/places/',
    cacheTtlMs: 60 * 60 * 1000,
  },

  ai: {
    anthropicApiKey: required('ANTHROPIC_API_KEY'),
    model: required('ANTHROPIC_MODEL', 'claude-sonnet-4-5-20250929'),
  },

  indexNowKey: required('INDEXNOW_KEY'),

  mediaCacheDir: require('path').join(__dirname, '..', 'media_cache'),
};
