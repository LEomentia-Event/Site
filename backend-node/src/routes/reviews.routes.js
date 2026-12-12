const fs = require('fs');
const path = require('path');
const express = require('express');
const { query } = require('../db');
const { requireAdmin } = require('../middleware/auth');
const { getGoogleReviews } = require('../services/places');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

async function getManualReviews() {
  const rows = await query('SELECT * FROM manual_google_reviews WHERE id = ? LIMIT 1', ['leomentia']);
  if (!rows.length) return null;
  const r = rows[0];
  return {
    rating: r.rating,
    total_ratings: r.total_ratings,
    google_maps_uri: r.google_maps_uri,
    reviews: typeof r.reviews === 'string' ? JSON.parse(r.reviews) : r.reviews || [],
  };
}

// Avis recopiés à la main depuis la fiche Google (backend-node/content/google-reviews.json).
// Quand ce fichier existe, le site n'appelle plus l'API Google Places (aucun coût).
const STATIC_REVIEWS_FILE = path.join(__dirname, '..', '..', 'content', 'google-reviews.json');

function getStaticReviews() {
  try {
    const { _info, ...data } = JSON.parse(fs.readFileSync(STATIC_REVIEWS_FILE, 'utf8'));
    if (!Array.isArray(data.reviews) || !data.reviews.length) return null;
    return { configured: true, source: 'static', ...data };
  } catch (e) {
    return null;
  }
}

router.get('/google-reviews', async (req, res, next) => {
  try {
    const staticReviews = getStaticReviews();
    if (staticReviews) return res.json(staticReviews);
    // Repli (fichier absent) : API Google, sans rafraîchissement forcé public.
    const data = await getGoogleReviews({ refresh: false, getManualReviews });
    res.json(data);
  } catch (e) {
    next(e);
  }
});

router.post('/manual-reviews', requireAdmin, asyncHandler(async (req, res) => {
  const { reviews = [], rating = 5.0, total_ratings, google_maps_uri = '' } = req.body || {};
  await query(
    `INSERT INTO manual_google_reviews (id, rating, total_ratings, google_maps_uri, reviews)
     VALUES ('leomentia', ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE rating = VALUES(rating), total_ratings = VALUES(total_ratings),
       google_maps_uri = VALUES(google_maps_uri), reviews = VALUES(reviews)`,
    [rating, total_ratings === undefined ? reviews.length : total_ratings, google_maps_uri, JSON.stringify(reviews)]
  );
  res.json({ message: 'Manual reviews saved', count: reviews.length });
}));

module.exports = router;
