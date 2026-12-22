const express = require('express');
const { randomUUID: uuidv4 } = require('crypto');
const { query, parseJsonField } = require('../db');
const { requireAdmin } = require('../middleware/auth');
const { slugify, uniqueSlug } = require('../utils/slug');
const { nowIso, mysqlToIso, isoToMysql } = require('../utils/dates');
const { driveAlbumImages } = require('../services/drive');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

function serializePost(p) {
  return {
    ...p,
    is_published: !!p.is_published,
    prestations: parseJsonField(p.prestations, []),
    gallery_images: parseJsonField(p.gallery_images, []),
    faq: parseJsonField(p.faq, []),
    created_at: mysqlToIso(p.created_at),
    updated_at: p.updated_at ? mysqlToIso(p.updated_at) : null,
  };
}

router.get('/blog', asyncHandler(async (req, res) => {
  const rows = await query('SELECT * FROM blog_posts WHERE is_published = 1 AND created_at <= UTC_TIMESTAMP() ORDER BY created_at DESC LIMIT 100');
  res.json(rows.map(serializePost));
}));

router.get('/blog/:slug', asyncHandler(async (req, res) => {
  const rows = await query('SELECT * FROM blog_posts WHERE slug = ? AND is_published = 1 AND created_at <= UTC_TIMESTAMP() LIMIT 1', [req.params.slug]);
  if (!rows.length) return res.status(404).json({ detail: 'Article non trouvé' });
  const post = serializePost(rows[0]);

  // Mariages réels : résout la galerie depuis un dossier Drive si fourni et pas déjà en base.
  if (post.post_type === 'real_wedding' && post.drive_folder_id && (!post.gallery_images || !post.gallery_images.length)) {
    try {
      const imgs = await driveAlbumImages(post.drive_folder_id);
      post.gallery_images = imgs.map((i) => i.full);
      if (!post.image_url && imgs.length) post.image_url = imgs[0].full;
    } catch (e) {
      console.error(`Résolution Drive du mariage réel échouée : ${e}`);
    }
  }
  res.json(post);
}));

router.post('/blog', requireAdmin, asyncHandler(async (req, res) => {
  const b = req.body || {};
  if (!b.title || !b.slug || !b.excerpt || !b.content || !b.category) {
    return res.status(422).json({ detail: 'title, slug, excerpt, content et category sont requis' });
  }
  const id = uuidv4();
  const slug = await uniqueSlug(slugify(b.slug));
  const createdAt = nowIso();
  await query(
    `INSERT INTO blog_posts
      (id, title, slug, excerpt, content, image_url, category, author, is_published, post_type,
       couple_names, location, venue, event_date, prestations, gallery_images, drive_folder_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      b.title,
      slug,
      b.excerpt,
      b.content,
      b.image_url || null,
      b.category,
      b.author || 'Virginie',
      b.is_published === undefined ? 1 : b.is_published ? 1 : 0,
      b.post_type || 'article',
      b.couple_names || null,
      b.location || null,
      b.venue || null,
      b.event_date || null,
      JSON.stringify(b.prestations || []),
      JSON.stringify(b.gallery_images || []),
      b.drive_folder_id || null,
      isoToMysql(createdAt),
    ]
  );
  const rows = await query('SELECT * FROM blog_posts WHERE id = ?', [id]);
  res.json(serializePost(rows[0]));
}));

module.exports = { router, serializePost };
