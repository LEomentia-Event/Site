const express = require('express');
const { randomUUID: uuidv4 } = require('crypto');
const { query } = require('../db');
const { requireAdmin } = require('../middleware/auth');
const { nowIso, mysqlToIso, isoToMysql } = require('../utils/dates');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

router.get('/gallery', asyncHandler(async (req, res) => {
  const rows = await query('SELECT * FROM gallery ORDER BY `order` ASC LIMIT 100');
  res.json(rows.map((it) => ({ ...it, is_featured: !!it.is_featured, created_at: mysqlToIso(it.created_at) })));
}));

router.post('/gallery', requireAdmin, asyncHandler(async (req, res) => {
  const { title, description = null, image_url, category, is_featured = false, order = 0 } = req.body || {};
  if (!title || !image_url || !category) {
    return res.status(422).json({ detail: 'title, image_url et category sont requis' });
  }
  const id = uuidv4();
  const createdAt = nowIso();
  await query(
    'INSERT INTO gallery (id, title, description, image_url, category, is_featured, `order`, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, title, description, image_url, category, is_featured ? 1 : 0, order, isoToMysql(createdAt)]
  );
  res.json({ id, title, description, image_url, category, is_featured, order, created_at: createdAt });
}));

module.exports = router;
