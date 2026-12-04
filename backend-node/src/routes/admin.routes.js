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
const { loginLimiter } = require('../middleware/rateLimits');
const crypto = require('crypto');
const { sendBrevoEmail } = require('../services/brevo');

// ============== DOUBLE AUTHENTIFICATION (code par email) ==============
// Après un mot de passe correct, un code à 6 chiffres est envoyé à l'adresse du
// compte admin ; la session n'est ouverte qu'avec ce code. Seule une empreinte
// (HMAC) du code est enregistrée. Code valable 10 minutes, 5 essais maximum.
const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const otpHash = (id, code) => crypto.createHmac('sha256', config.jwtSecret).update(`${id}:${code}`).digest('hex');
const maskEmail = (e) => e.replace(/^(.)[^@]*(@.*)$/, (m, a, b) => `${a}•••${b}`);

async function issueOtp(email, name) {
  const id = uuidv4();
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const now = new Date();
  await query('DELETE FROM admin_otp WHERE email = ? OR expires_at < ?', [email, isoToMysql(now.toISOString())]);
  await query(
    'INSERT INTO admin_otp (id, email, code_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
    [id, email, otpHash(id, code), isoToMysql(new Date(now.getTime() + OTP_TTL_MS).toISOString()), isoToMysql(now.toISOString())]
  );
  const sent = await sendBrevoEmail({
    toEmail: email,
    toName: name || 'Léomentia Event',
    subject: `Votre code de connexion : ${code}`,
    htmlContent: `
      <div style="font-family: Arial, Helvetica, sans-serif; font-size: 15px; line-height: 1.6; color: #222222;">
        <p>Bonjour,</p>
        <p>Voici votre code pour vous connecter à l'espace admin de leomentia-event.fr :</p>
        <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; margin: 20px 0;">${code}</p>
        <p>Il est valable 10 minutes.</p>
        <p style="font-size: 13px; color: #666666;">Si vous n'êtes pas à l'origine de cette connexion, quelqu'un connaît votre mot de passe : changez-le rapidement.</p>
      </div>`,
  });
  if (!sent) {
    await query('DELETE FROM admin_otp WHERE id = ?', [id]);
    return null;
  }
  return id;
}

// Au-delà de ce nombre d'échecs sur un même compte (toutes IP confondues),
// le compte est verrouillé 15 minutes : protège contre un essai réparti sur
// de nombreuses adresses IP.
const ACCOUNT_MAX_FAILURES = 20;

const router = express.Router();

// ============== AUTH ==============

router.post('/admin/login', loginLimiter, asyncHandler(async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  // req.ip : adresse fournie par le proxy Hostinger (non falsifiable, voir server.js).
  const ip = req.ip || req.socket?.remoteAddress || '';
  const identifier = `${ip}:${email}`;
  const accountId = `compte:${email}`;
  const now = Date.now();

  const isLocked = async (id, max) => {
    const rows = await query('SELECT * FROM login_attempts WHERE identifier = ? LIMIT 1', [id]);
    if (!rows.length || rows[0].count < max) return false;
    const lockedUntil = new Date(String(rows[0].last).replace(' ', 'T') + 'Z').getTime() + 15 * 60 * 1000;
    if (now < lockedUntil) return true;
    await query('DELETE FROM login_attempts WHERE identifier = ?', [id]);
    return false;
  };
  if ((await isLocked(identifier, 5)) || (await isLocked(accountId, ACCOUNT_MAX_FAILURES))) {
    console.warn(`[sécurité] connexion admin refusée (verrou) pour ${ip}`);
    return res.status(429).json({ detail: 'Trop de tentatives. Réessayez dans 15 minutes.' });
  }

  const users = await query('SELECT * FROM users WHERE email = ? AND role = ? LIMIT 1', [email, 'admin']);
  const user = users[0];
  const valid = user && (await bcrypt.compare(password, user.password_hash));
  if (!valid) {
    for (const id of [identifier, accountId]) {
      await query(
        `INSERT INTO login_attempts (identifier, count, last) VALUES (?, 1, ?)
         ON DUPLICATE KEY UPDATE count = count + 1, last = VALUES(last)`,
        [id, isoToMysql(nowIso())]
      );
    }
    console.warn(`[sécurité] échec de connexion admin depuis ${ip}`);
    return res.status(401).json({ detail: 'Email ou mot de passe incorrect' });
  }
  await query('DELETE FROM login_attempts WHERE identifier IN (?, ?)', [identifier, accountId]);
  // Mot de passe correct : on envoie le code par email (pas encore de session).
  const challenge = await issueOtp(email, user.name);
  if (!challenge) {
    return res.status(503).json({ detail: "Impossible d'envoyer le code de connexion par email. Réessayez dans un instant." });
  }
  res.json({ otp_required: true, challenge, sent_to: maskEmail(email) });
}));

router.post('/admin/login/verify', loginLimiter, asyncHandler(async (req, res) => {
  const challenge = String(req.body?.challenge || '');
  const code = String(req.body?.code || '').replace(/\s+/g, '');
  const rows = await query('SELECT * FROM admin_otp WHERE id = ? LIMIT 1', [challenge]);
  const otp = rows[0];
  const expired = !otp || otp.used || new Date(String(otp.expires_at).replace(' ', 'T') + 'Z').getTime() < Date.now();
  if (expired || otp.attempts >= OTP_MAX_ATTEMPTS) {
    return res.status(401).json({ detail: 'Code expiré. Reconnectez-vous pour en recevoir un nouveau.' });
  }
  const expected = Buffer.from(otp.code_hash, 'hex');
  const given = Buffer.from(otpHash(otp.id, code), 'hex');
  if (!/^\d{6}$/.test(code) || !crypto.timingSafeEqual(expected, given)) {
    await query('UPDATE admin_otp SET attempts = attempts + 1 WHERE id = ?', [otp.id]);
    console.warn(`[sécurité] code de connexion admin erroné depuis ${req.ip}`);
    return res.status(401).json({ detail: 'Code incorrect.' });
  }
  await query('UPDATE admin_otp SET used = 1 WHERE id = ?', [otp.id]);
  const users = await query('SELECT * FROM users WHERE email = ? AND role = ? LIMIT 1', [otp.email, 'admin']);
  if (!users.length) return res.status(401).json({ detail: 'Utilisateur introuvable' });
  res.json({ token: createToken(otp.email), user: { email: otp.email, name: users[0].name || 'Admin' } });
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

// Génération d'articles par IA : abandonnée (pas de clé payante). La route est
// désactivée pour ne plus faire de requêtes sortantes vers des adresses
// fournies par l'utilisateur (audit de sécurité du 04/12/2026, risque SSRF).
const AI_GENERATION_ENABLED = false;

router.post('/admin/generate', requireAdmin, asyncHandler(async (req, res) => {
  if (!AI_GENERATION_ENABLED) {
    return res.status(410).json({ detail: 'La génération automatique d’articles est désactivée.' });
  }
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
