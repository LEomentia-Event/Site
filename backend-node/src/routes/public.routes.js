const express = require('express');
const { query, parseJsonField } = require('../db');
const config = require('../config');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

router.get('/blog-showcase', asyncHandler(async (req, res) => {
  const rows = await query(
    'SELECT slug, showcase_hotspot FROM blog_posts WHERE is_published = 1 AND created_at <= UTC_TIMESTAMP() AND showcase_hotspot IS NOT NULL LIMIT 20'
  );
  const out = {};
  for (const p of rows) {
    if (p.showcase_hotspot) out[p.showcase_hotspot] = `/blog/${p.slug}`;
  }
  res.json(out);
}));

function xmlEscape(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

router.get('/sitemap-blog.xml', asyncHandler(async (req, res) => {
  const rows = await query(
    'SELECT slug, image_url, gallery_images, created_at, updated_at FROM blog_posts WHERE is_published = 1 AND created_at <= UTC_TIMESTAMP() LIMIT 500'
  );
  const items = rows.map((p) => {
    const lastmod = String(p.updated_at || p.created_at || '').slice(0, 10);
    const gallery = parseJsonField(p.gallery_images, []);
    const imgs = [p.image_url, ...gallery].filter(Boolean).slice(0, 20);
    const imgXml = imgs
      .map((i) => `<image:image><image:loc>${xmlEscape(i.startsWith('http') ? i : config.siteUrl + i)}</image:loc></image:image>`)
      .join('');
    return (
      `<url><loc>${config.siteUrl}/blog/${xmlEscape(p.slug)}</loc>` +
      (lastmod ? `<lastmod>${lastmod}</lastmod>` : '') +
      `<changefreq>monthly</changefreq><priority>0.7</priority>${imgXml}</url>`
    );
  });
  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" ' +
    'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' +
    items.join('') +
    '</urlset>';
  res.set('Cache-Control', 'public, max-age=900');
  res.type('application/xml').send(xml);
}));

module.exports = router;
