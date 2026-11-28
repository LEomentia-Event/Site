const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const { Readable } = require('stream');
const config = require('../config');
const { query, getSetting } = require('../db');

const driveCache = { data: null, ts: 0 };
const videoCache = { data: null, ts: 0 };
const mediaLocks = new Map();

function driveImageUrls(fileId) {
  return {
    thumb: `https://drive.google.com/thumbnail?id=${fileId}&sz=w800`,
    full: `https://drive.google.com/thumbnail?id=${fileId}&sz=w2000`,
  };
}

async function driveList(params) {
  const url = new URL(config.drive.filesUrl);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) {
    const text = await r.text().catch(() => '');
    console.error(`Drive API error ${r.status}: ${text.slice(0, 300)}`);
    const err = new Error('Google Drive API error');
    err.status = 502;
    throw err;
  }
  return r.json();
}

async function driveAlbumImages(folderId) {
  const q = `'${folderId}' in parents and mimeType contains 'image/' and trashed=false`;
  const images = [];
  let pageToken;
  for (;;) {
    const params = {
      key: config.drive.apiKey,
      q,
      fields: 'nextPageToken, files(id,name)',
      pageSize: 100,
      orderBy: 'name_natural',
    };
    if (pageToken) params.pageToken = pageToken;
    const data = await driveList(params);
    for (const f of data.files || []) {
      images.push({ id: f.id, name: f.name || '', ...driveImageUrls(f.id) });
    }
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }
  return images;
}

async function driveFolderVideos(folderId) {
  const q = `'${folderId}' in parents and mimeType contains 'video/' and trashed=false`;
  const videos = [];
  let pageToken;
  for (;;) {
    const params = {
      key: config.drive.apiKey,
      q,
      fields: 'nextPageToken, files(id,name)',
      pageSize: 100,
      orderBy: 'name_natural',
    };
    if (pageToken) params.pageToken = pageToken;
    const data = await driveList(params);
    for (const f of data.files || []) {
      videos.push({
        id: f.id,
        name: f.name || '',
        embed: `https://drive.google.com/file/d/${f.id}/preview`,
        thumb: `https://drive.google.com/thumbnail?id=${f.id}&sz=w800`,
      });
    }
    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }
  return videos;
}

async function fetchDriveAlbums() {
  const folderQ = `'${config.drive.rootFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const folderData = await driveList({
    key: config.drive.apiKey,
    fields: 'files(id,name)',
    pageSize: 100,
    orderBy: 'name_natural',
    q: folderQ,
  });
  const folders = folderData.files || [];
  const albums = [];
  if (folders.length) {
    for (const f of folders) {
      if (config.drive.excludeFolders.includes(f.name.trim().toLowerCase())) continue;
      const imgs = await driveAlbumImages(f.id);
      const vids = await driveFolderVideos(f.id);
      if (imgs.length || vids.length) {
        albums.push({ id: f.id, name: f.name, count: imgs.length, video_count: vids.length, images: imgs, videos: vids });
      }
    }
  } else {
    const imgs = await driveAlbumImages(config.drive.rootFolderId);
    const vids = await driveFolderVideos(config.drive.rootFolderId);
    if (imgs.length || vids.length) {
      albums.push({
        id: config.drive.rootFolderId,
        name: 'Galerie',
        count: imgs.length,
        video_count: vids.length,
        images: imgs,
        videos: vids,
      });
    }
  }
  return albums;
}

async function withCovers(albums) {
  const coverRows = await query('SELECT album_id, image_id FROM album_covers');
  const covers = Object.fromEntries(coverRows.map((r) => [r.album_id, r.image_id]));
  const saved = (await getSetting('album_order')) || [];
  const rank = Object.fromEntries(saved.map((id, i) => [id, i]));
  const sorted = [...albums].sort((a, b) => (rank[a.id] ?? -1) - (rank[b.id] ?? -1));
  return sorted.map((a) => {
    const cover = a.images.find((i) => i.id === covers[a.id]);
    return { ...a, cover_id: cover ? cover.id : null, cover: cover ? cover.thumb : null };
  });
}

async function getAlbums(refresh) {
  if (!(config.drive.apiKey && config.drive.rootFolderId)) {
    return { configured: false, albums: [] };
  }
  const now = Date.now();
  if (!refresh && driveCache.data && now - driveCache.ts < config.drive.cacheTtlMs) {
    return { configured: true, cached: true, albums: await withCovers(driveCache.data) };
  }
  try {
    const albums = await fetchDriveAlbums();
    driveCache.data = albums;
    driveCache.ts = now;
    return { configured: true, cached: false, albums: await withCovers(albums) };
  } catch (e) {
    if (driveCache.data) {
      return { configured: true, cached: true, albums: await withCovers(driveCache.data) };
    }
    throw e;
  }
}

async function fetchDriveVideos() {
  let videos = await driveFolderVideos(config.drive.rootFolderId);
  const folderQ = `'${config.drive.rootFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const folderData = await driveList({
    key: config.drive.apiKey,
    fields: 'files(id,name)',
    pageSize: 100,
    orderBy: 'name_natural',
    q: folderQ,
  });
  for (const f of folderData.files || []) {
    videos = videos.concat(await driveFolderVideos(f.id));
  }
  return videos;
}

async function getVideos(refresh) {
  if (!(config.drive.apiKey && config.drive.rootFolderId)) {
    return { configured: false, videos: [] };
  }
  const now = Date.now();
  if (!refresh && videoCache.data && now - videoCache.ts < config.drive.cacheTtlMs) {
    return { configured: true, cached: true, videos: videoCache.data };
  }
  try {
    const videos = await fetchDriveVideos();
    videoCache.data = videos;
    videoCache.ts = now;
    return { configured: true, cached: false, videos };
  } catch (e) {
    if (videoCache.data) {
      return { configured: true, cached: true, videos: videoCache.data };
    }
    throw e;
  }
}

async function ensureMediaCached(fileId) {
  await fsp.mkdir(config.mediaCacheDir, { recursive: true });
  const filePath = path.join(config.mediaCacheDir, fileId);
  if (fs.existsSync(filePath) && fs.statSync(filePath).size > 0) return filePath;

  if (!mediaLocks.has(fileId)) mediaLocks.set(fileId, Promise.resolve());
  const previous = mediaLocks.get(fileId);
  const run = previous.then(async () => {
    if (fs.existsSync(filePath) && fs.statSync(filePath).size > 0) return filePath;
    const tmpPath = `${filePath}.part`;
    const downloadUrls = [
      `https://drive.google.com/uc?export=download&id=${fileId}`,
      `https://drive.usercontent.google.com/download?id=${fileId}&export=download`,
      `${config.drive.filesUrl}/${fileId}?alt=media&key=${config.drive.apiKey}`,
    ];
    let lastStatus = null;
    for (const url of downloadUrls) {
      try {
        const resp = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(180000) });
        lastStatus = resp.status;
        const ctype = resp.headers.get('content-type') || '';
        if (!resp.ok || ctype.startsWith('text/html') || !resp.body) continue;
        const out = fs.createWriteStream(tmpPath);
        await new Promise((resolve, reject) => {
          Readable.fromWeb(resp.body).pipe(out).on('finish', resolve).on('error', reject);
        });
        if (fs.existsSync(tmpPath) && fs.statSync(tmpPath).size > 0) {
          await fsp.rename(tmpPath, filePath);
          console.log(`Média Drive mis en cache ${fileId} (${fs.statSync(filePath).size} octets)`);
          return filePath;
        }
      } catch (e) {
        console.error(`Tentative de téléchargement Drive échouée (${url.slice(0, 60)}...): ${e}`);
      }
    }
    console.error(`Erreur téléchargement Drive pour ${fileId} (dernier statut ${lastStatus})`);
    const err = new Error('Drive download error');
    err.status = 502;
    throw err;
  });
  mediaLocks.set(fileId, run.catch(() => {}));
  return run;
}

module.exports = {
  getAlbums,
  getVideos,
  ensureMediaCached,
  driveAlbumImages,
};
