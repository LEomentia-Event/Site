const { query } = require('../db');

/** Équivalent de slugify() côté Python (NFKD + strip des diacritiques). */
function slugify(text) {
  const ascii = (text || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, ''); // retire les accents
  return ascii
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Garantit un slug unique en table blog_posts (suffixe -2, -3, ... si collision). */
async function uniqueSlug(base, excludeId = null) {
  let slug = base || 'article';
  let i = 2;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const rows = excludeId
      ? await query('SELECT id FROM blog_posts WHERE slug = ? AND id <> ? LIMIT 1', [slug, excludeId])
      : await query('SELECT id FROM blog_posts WHERE slug = ? LIMIT 1', [slug]);
    if (!rows.length) return slug;
    slug = `${base}-${i}`;
    i += 1;
  }
}

module.exports = { slugify, uniqueSlug };
