const express = require('express');
const bcrypt = require('bcryptjs');
const { randomUUID: uuidv4 } = require('crypto');
const { query, parseJsonField } = require('../db');
const { requireAdmin, createToken } = require('../middleware/auth');
const { slugify, uniqueSlug } = require('../utils/slug');
const { nowIso, mysqlToIso, isoToMysql } = require('../utils/dates');
const { notifyIndexNow } = require('../services/indexnow');
const { fetchInstagramCaption, instagramCode } = require('../services/instagram');
const { HOTSPOTS, callAnthropic } = require('../services/ai');
const config = require('../config');
const { serializePost } = require('./blog.routes');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

// ============== AUTH ==============

router.post('/admin/login', asyncHandler(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const ip = (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').toString().split(',')[0].trim();
  const identifier = `${ip}:${email}`;
  const now = Date.now();

  const attempts = await query('SELECT * FROM login_attempts WHERE identifier = ? LIMIT 1', [identifier]);
  if (attempts.length && attempts[0].count >= 5) {
    const lockedUntil = new Date(attempts[0].last.replace(' ', 'T') + 'Z').getTime() + 15 * 60 * 1000;
    if (now < lockedUntil) {
      return res.status(429).json({ detail: 'Trop de tentatives. Réessayez dans 15 minutes.' });
    }
    await query('DELETE FROM login_attempts WHERE identifier = ?', [identifier]);
  }

  const users = await query('SELECT * FROM users WHERE email = ? AND role = ? LIMIT 1', [email, 'admin']);
  const user = users[0];
  const valid = user && (await bcrypt.compare(password, user.password_hash));
  if (!valid) {
    await query(
      `INSERT INTO login_attempts (identifier, count, last) VALUES (?, 1, ?)
       ON DUPLICATE KEY UPDATE count = count + 1, last = VALUES(last)`,
      [identifier, isoToMysql(nowIso())]
    );
    return res.status(401).json({ detail: 'Email ou mot de passe incorrect' });
  }
  await query('DELETE FROM login_attempts WHERE identifier = ?', [identifier]);
  res.json({ token: createToken(email), user: { email, name: user.name || 'Admin' } });
}));

router.get('/admin/me', requireAdmin, asyncHandler(async (req, res) => {
  res.json(req.admin);
}));

// ============== GÉNÉRATION IA ==============

async function runGeneration(jobId, instagramUrl, topic, hotspot) {
  try {
    const caption = instagramUrl ? await fetchInstagramCaption(instagramUrl) : '';
    const existing = await query(
      'SELECT title, slug FROM blog_posts WHERE is_published = 1 ORDER BY created_at DESC LIMIT 50'
    );
    const links = existing.map((p) => `- ${p.title} : /blog/${p.slug}`).join('\n');
    const theme = topic || (hotspot ? HOTSPOTS[hotspot] : '') || '';
    const prompt =
      `Thème / angle souhaité : ${theme || 'déduis-le de la publication Instagram'}\n\n` +
      `Légende de la publication Instagram de Virginie (source d'inspiration, à enrichir largement) :\n` +
      `${caption || '(indisponible — rédige à partir du thème avec ton expertise)'}\n\n` +
      `Articles existants pour le maillage interne :\n${links || '(aucun)'}`;

    const text = await callAnthropic(prompt);
    const data = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
    const slug = await uniqueSlug(slugify(data.focus_keyword || data.title));
    const now = nowIso();
    const postId = uuidv4();
    await query(
      `INSERT INTO blog_posts
        (id, title, slug, excerpt, meta_description, content, category, focus_keyword, faq,
         image_url, author, is_published, post_type, prestations, gallery_images, drive_folder_id,
         instagram_url, showcase_hotspot, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Virginie', 0, 'article', ?, ?, NULL, ?, NULL, ?, ?)`,
      [
        postId,
        data.title,
        slug,
        data.excerpt || '',
        data.meta_description || '',
        data.content,
        data.category || 'Conseils',
        data.focus_keyword || '',
        JSON.stringify(data.faq || []),
        JSON.stringify([]),
        JSON.stringify([]),
        instagramUrl || null,
        isoToMysql(now),
        isoToMysql(now),
      ]
    );
    if (hotspot && HOTSPOTS[hotspot]) {
      await setHotspot(postId, hotspot);
    }
    await query('UPDATE ai_jobs SET status = ?, post_id = ? WHERE id = ?', ['done', postId, jobId]);
  } catch (e) {
    console.error('La génération IA a échoué', e);
    await query('UPDATE ai_jobs SET status = ?, error = ? WHERE id = ?', ['error', String(e.message || e).slice(0, 300), jobId]);
  }
}

async function setHotspot(postId, hotspot) {
  if (hotspot) {
    await query('UPDATE blog_posts SET showcase_hotspot = NULL WHERE showcase_hotspot = ? AND id <> ?', [hotspot, postId]);
  }
  await query('UPDATE blog_posts SET showcase_hotspot = ? WHERE id = ?', [hotspot || null, postId]);
}

router.post('/admin/generate', requireAdmin, asyncHandler(async (req, res) => {
  const { instagram_url = '', topic = '', hotspot = null } = req.body || {};
  if (!(instagram_url || topic || hotspot)) {
    return res.status(400).json({ detail: 'Indiquez un lien Instagram ou un thème.' });
  }
  if (instagram_url && !instagramCode(instagram_url)) {
    return res.status(400).json({ detail: 'Lien Instagram invalide.' });
  }
  const jobId = uuidv4();
  await query('INSERT INTO ai_jobs (id, status, created_at) VALUES (?, ?, ?)', [jobId, 'running', isoToMysql(nowIso())]);
  // Tâche de fond — le client interroge GET /admin/jobs/:id (polling), comme dans la version d'origine.
  runGeneration(jobId, instagram_url, topic, hotspot);
  res.json({ job_id: jobId });
}));

router.get('/admin/jobs/:jobId', requireAdmin, asyncHandler(async (req, res) => {
  const rows = await query('SELECT * FROM ai_jobs WHERE id = ? LIMIT 1', [req.params.jobId]);
  if (!rows.length) return res.status(404).json({ detail: 'Tâche introuvable' });
  const job = rows[0];
  const startedAt = new Date(job.created_at.replace(' ', 'T') + 'Z').getTime();
  if (job.status === 'running' && Date.now() - startedAt > 6 * 60 * 1000) {
    const error = 'La rédaction a été interrompue, relancez la génération.';
    await query('UPDATE ai_jobs SET status = ?, error = ? WHERE id = ?', ['error', error, job.id]);
    job.status = 'error';
    job.error = error;
  }
  res.json({ ...job, created_at: mysqlToIso(job.created_at) });
}));

// ============== CRUD ARTICLES (ADMIN) ==============

router.get('/admin/posts', requireAdmin, asyncHandler(async (req, res) => {
  const rows = await query('SELECT * FROM blog_posts ORDER BY created_at DESC LIMIT 200');
  res.json(rows.map((p) => ({ ...serializePost(p), content: undefined })));
}));

router.get('/admin/posts/:postId', requireAdmin, asyncHandler(async (req, res) => {
  const rows = await query('SELECT * FROM blog_posts WHERE id = ? LIMIT 1', [req.params.postId]);
  if (!rows.length) return res.status(404).json({ detail: 'Article introuvable' });
  res.json(serializePost(rows[0]));
}));

router.put('/admin/posts/:postId', requireAdmin, asyncHandler(async (req, res) => {
  const existing = await query('SELECT * FROM blog_posts WHERE id = ? LIMIT 1', [req.params.postId]);
  if (!existing.length) return res.status(404).json({ detail: 'Article introuvable' });

  const allowed = [
    'title', 'slug', 'excerpt', 'meta_description', 'content', 'category',
    'image_url', 'gallery_images', 'faq', 'instagram_url', 'is_published',
  ];
  const sets = [];
  const values = [];
  for (const key of allowed) {
    if (req.body?.[key] === undefined) continue;
    let value = req.body[key];
    if (key === 'slug') {
      value = await uniqueSlug(slugify(value), req.params.postId);
    }
    if (key === 'gallery_images' || key === 'faq') value = JSON.stringify(value);
    if (key === 'is_published') value = value ? 1 : 0;
    sets.push(`${key} = ?`);
    values.push(value);
  }
  sets.push('updated_at = ?');
  values.push(isoToMysql(nowIso()));
  values.push(req.params.postId);
  await query(`UPDATE blog_posts SET ${sets.join(', ')} WHERE id = ?`, values);

  const rows = await query('SELECT * FROM blog_posts WHERE id = ? LIMIT 1', [req.params.postId]);
  const updated = serializePost(rows[0]);
  if (updated.is_published) {
    await notifyIndexNow([`${config.siteUrl}/blog/${updated.slug}`, `${config.siteUrl}/blog`], req);
  }
  res.json(updated);
}));

router.put('/admin/posts/:postId/hotspot', requireAdmin, asyncHandler(async (req, res) => {
  const { hotspot = null } = req.body || {};
  if (hotspot && !HOTSPOTS[hotspot]) return res.status(400).json({ detail: 'Point inconnu' });
  const existing = await query('SELECT id FROM blog_posts WHERE id = ? LIMIT 1', [req.params.postId]);
  if (!existing.length) return res.status(404).json({ detail: 'Article introuvable' });
  await setHotspot(req.params.postId, hotspot);
  res.json({ ok: true });
}));

router.delete('/admin/posts/:postId', requireAdmin, asyncHandler(async (req, res) => {
  const result = await query('DELETE FROM blog_posts WHERE id = ?', [req.params.postId]);
  if (!result.affectedRows) return res.status(404).json({ detail: 'Article introuvable' });
  res.json({ ok: true });
}));

module.exports = router;
