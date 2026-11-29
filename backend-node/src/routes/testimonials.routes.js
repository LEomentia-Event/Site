const express = require('express');
const { randomUUID: uuidv4 } = require('crypto');
const { query } = require('../db');
const { requireAdmin } = require('../middleware/auth');
const { nowIso, mysqlToIso, isoToMysql } = require('../utils/dates');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

router.get('/testimonials', asyncHandler(async (req, res) => {
  const rows = await query('SELECT * FROM testimonials ORDER BY created_at DESC LIMIT 100');
  res.json(rows.map((t) => ({ ...t, is_featured: !!t.is_featured, created_at: mysqlToIso(t.created_at) })));
}));

router.post('/testimonials', requireAdmin, asyncHandler(async (req, res) => {
  const { couple_names, wedding_date, content, rating = 5, image_url = null, is_featured = false } = req.body || {};
  if (!couple_names || !wedding_date || !content) {
    return res.status(422).json({ detail: 'couple_names, wedding_date et content sont requis' });
  }
  const id = uuidv4();
  const createdAt = nowIso();
  await query(
    'INSERT INTO testimonials (id, couple_names, wedding_date, content, rating, image_url, is_featured, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, couple_names, wedding_date, content, rating, image_url, is_featured ? 1 : 0, isoToMysql(createdAt)]
  );
  res.json({ id, couple_names, wedding_date, content, rating, image_url, is_featured, created_at: createdAt });
}));

module.exports = router;
