const express = require('express');
const fs = require('fs');
const drive = require('../services/drive');
const { requireAdmin } = require('../middleware/auth');
const { query, setSetting } = require('../db');
const config = require('../config');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

// Fichiers que le relais a le droit de servir (audit de sécurité du 04/12/2026) :
// la vidéo d'en-tête de l'accueil + les vidéos des albums publiés. Tout autre
// identifiant Drive est refusé (404), pour que le serveur ne puisse pas servir
// de relais vers d'autres fichiers du Drive.
const HERO_VIDEO_IDS = (process.env.DRIVE_STREAM_IDS || '1AbLHKcd79Fmez_dbjb_oziIUmO09-ac0')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const DRIVE_ID_RE = /^[A-Za-z0-9_-]{10,100}$/;

async function isStreamAllowed(fileId) {
  if (!DRIVE_ID_RE.test(fileId)) return false;
  if (HERO_VIDEO_IDS.includes(fileId)) return true;
  try {
    const [albums, videos] = await Promise.all([drive.getAlbums(false), drive.getVideos(false)]);
    const ids = new Set([
      ...(videos.videos || []).map((v) => v.id),
      ...(albums.albums || []).flatMap((a) => (a.videos || []).map((v) => v.id)),
    ]);
    return ids.has(fileId);
  } catch {
    return false;
  }
}

router.get('/drive/albums', async (req, res, next) => {
  try {
    const data = await drive.getAlbums(req.query.refresh === '1');
    res.json(data);
  } catch (e) {
    next(e);
  }
});

router.get('/drive/videos', async (req, res, next) => {
  try {
    const data = await drive.getVideos(req.query.refresh === '1');
    res.json(data);
  } catch (e) {
    next(e);
  }
});

router.put('/admin/album-order', requireAdmin, asyncHandler(async (req, res) => {
  const { ids } = req.body || {};
  await setSetting('album_order', ids || []);
  res.json({ ok: true });
}));

router.put('/admin/album-cover', requireAdmin, asyncHandler(async (req, res) => {
  const { album_id, image_id } = req.body || {};
  if (image_id) {
    await query(
      'INSERT INTO album_covers (album_id, image_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE image_id = VALUES(image_id)',
      [album_id, image_id]
    );
  } else {
    await query('DELETE FROM album_covers WHERE album_id = ?', [album_id]);
  }
  res.json({ ok: true });
}));

// Sert une vidéo Drive depuis le cache disque local (téléchargée une seule fois), avec support des Range (206).
router.get('/drive/stream/:fileId', async (req, res, next) => {
  try {
    if (!config.drive.apiKey) {
      return res.status(404).json({ detail: 'Drive not configured' });
    }
    if (!(await isStreamAllowed(req.params.fileId))) {
      return res.status(404).json({ detail: 'Introuvable' });
    }
    const filePath = await drive.ensureMediaCached(req.params.fileId);
    const stat = fs.statSync(filePath);
    const fileSize = stat.size;

    let start = 0;
    let end = fileSize - 1;
    let status = 200;
    const range = req.headers.range;
    if (range && range.startsWith('bytes=')) {
      const [sRaw, eRaw] = range.replace('bytes=', '').split('-');
      start = sRaw ? parseInt(sRaw, 10) : 0;
      end = eRaw ? parseInt(eRaw, 10) : fileSize - 1;
      end = Math.min(end, fileSize - 1);
      start = Math.max(0, Math.min(start, end));
      status = 206;
    }

    // Détection simple du type (mp4/webm), comme côté Python.
    const fd = fs.openSync(filePath, 'r');
    const head = Buffer.alloc(16);
    fs.readSync(fd, head, 0, 16, 0);
    fs.closeSync(fd);
    let mediaType = 'video/mp4';
    if (head.slice(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) mediaType = 'video/webm';

    res.status(status);
    res.set({
      'accept-ranges': 'bytes',
      'content-length': String(end - start + 1),
      'cache-control': 'public, max-age=86400',
      'content-type': mediaType,
    });
    if (status === 206) res.set('content-range', `bytes ${start}-${end}/${fileSize}`);

    fs.createReadStream(filePath, { start, end }).pipe(res);
  } catch (e) {
    next(e);
  }
});

module.exports = router;
