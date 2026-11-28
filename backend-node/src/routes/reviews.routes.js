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

router.get('/google-reviews', async (req, res, next) => {
  try {
    const data = await getGoogleReviews({ refresh: req.query.refresh === '1', getManualReviews });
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
