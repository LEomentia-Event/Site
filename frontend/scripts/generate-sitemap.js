/* Auto-generates public/sitemap.xml at build time.
   Combines the static routes with every published blog post fetched live from
   the backend API (/api/blog), and enriches each <url> with <image:image>
   entries (Google image sitemap extension) to boost Google Images visibility.

   Google only uses <image:loc> today (image:title/caption/license were
   deprecated in 2022), so we emit <image:loc> only.

   Non-fatal: if the API is unreachable, it still writes the routes it can and
   logs a warning (never blocks the build). */
const fs = require('fs');
const path = require('path');

const SITE_URL = (process.env.SITE_URL || 'https://leomentia-event.fr').replace(/\/+$/, '');

function readEnv(key) {
  try {
    const content = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
    const line = content.split('\n').find((l) => l.trim().startsWith(key + '='));
    return line ? line.slice(line.indexOf('=') + 1).trim() : '';
  } catch (e) {
    return '';
  }
}

const API_BASE = (process.env.REACT_APP_BACKEND_URL || readEnv('REACT_APP_BACKEND_URL') || '').replace(/\/+$/, '');
const MAX_GALLERY_IMAGES = 50;

function xmlEscape(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// Turn an internal path (/images/x.webp) into an absolute URL; keep absolute URLs as-is.
function absolutize(src) {
  if (!src) return null;
  if (/^https?:\/\//i.test(src)) return src;
  return `${SITE_URL}${src.startsWith('/') ? '' : '/'}${src}`;
}

// Static internal images shown on each page.
const STATIC_IMAGES = {
  '/': [
    '/images/hero-poster.webp',
    '/images/wedding-planner-valenciennes.webp',
    '/images/showcase.webp',
    '/images/organisation-mariage-hauts-de-france.webp',
    '/images/service-partial.webp',
    '/images/service-coordination.webp',
    '/images/service-custom.webp',
    '/images/cta-background.webp',
  ],
  '/services': [
    '/images/organisation-mariage-hauts-de-france.webp',
    '/images/service-partial.webp',
    '/images/service-coordination.webp',
    '/images/service-custom.webp',
  ],
};

const STATIC_ROUTES = [
  { loc: '/', changefreq: 'weekly', priority: '1.0', src: ['src/pages/HomePage.jsx', 'src/components/HomeFaq.jsx', 'src/lib/schema.js'] },
  { loc: '/a-propos', changefreq: 'monthly', priority: '0.7', src: ['src/pages/AboutPage.jsx', 'src/components/AboutStory.jsx', 'src/lib/schema.js'] },
  { loc: '/services', changefreq: 'monthly', priority: '0.9', src: ['src/pages/ServicesPage.jsx', 'src/components/HomeFaq.jsx'] },
  { loc: '/galerie', changefreq: 'monthly', priority: '0.8', src: ['src/pages/GalleryPage.jsx'] },
  { loc: '/temoignages', changefreq: 'monthly', priority: '0.7', src: ['src/pages/TestimonialsPage.jsx', 'src/components/GoogleReviews.jsx'] },
  { loc: '/blog', changefreq: 'weekly', priority: '0.7', src: ['src/pages/BlogPage.jsx'] },
  { loc: '/contact', changefreq: 'monthly', priority: '0.9', src: ['src/pages/ContactPage.jsx'] },
  { loc: '/retroplanning-mariage', changefreq: 'monthly', priority: '0.8', src: ['src/pages/GuidePage.jsx', 'src/components/GuideOffer.jsx'] },
  { loc: '/politique-de-confidentialite', changefreq: 'yearly', priority: '0.3', src: ['src/pages/PrivacyPage.jsx'] },
  { loc: '/mentions-legales', changefreq: 'yearly', priority: '0.3', src: ['src/pages/LegalPage.jsx'] },
];

// Real last-modified date of a static page = latest git commit touching its source files.
function gitLastmod(files) {
  try {
    const out = require('child_process')
      .execSync(`git log -1 --format=%cI -- ${files.join(' ')}`, { cwd: path.join(__dirname, '..'), stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
    return out ? out.slice(0, 10) : null;
  } catch (e) {
    return null;
  }
}

const dayOf = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : null);
const latest = (dates) => dates.filter(Boolean).sort().pop() || null;

function imagesXml(images) {
  const uniq = [...new Set(images.map(absolutize).filter(Boolean))];
  return uniq
    .map((u) => `    <image:image>\n      <image:loc>${xmlEscape(u)}</image:loc>\n    </image:image>`)
    .join('\n');
}

function urlXml({ loc, lastmod, changefreq, priority, images }) {
  const imgs = images && images.length ? '\n' + imagesXml(images) : '';
  return (
    '  <url>\n' +
    `    <loc>${SITE_URL}${loc}</loc>\n` +
    (lastmod ? `    <lastmod>${lastmod}</lastmod>\n` : '') +
    `    <changefreq>${changefreq}</changefreq>\n` +
    `    <priority>${priority}</priority>` +
    imgs +
    '\n  </url>'
  );
}

async function fetchJson(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

async function fetchPosts() {
  if (!API_BASE) throw new Error('REACT_APP_BACKEND_URL not set');
  return fetchJson(`${API_BASE}/api/blog`);
}

async function fetchGalleryImages() {
  if (!API_BASE) return [];
  try {
    const data = await fetchJson(`${API_BASE}/api/drive/albums`);
    const albums = (data && data.albums) || [];
    const urls = [];
    for (const a of albums) {
      for (const img of a.images || []) {
        if (img.full) urls.push(img.full);
      }
    }
    return urls.slice(0, MAX_GALLERY_IMAGES);
  } catch (e) {
    console.warn(`[sitemap] WARNING: gallery images unavailable (${e.message}).`);
    return [];
  }
}

async function main() {
  let posts = [];
  try {
    posts = await fetchPosts();
    console.log(`[sitemap] fetched ${posts.length} published blog post(s) from API`);
  } catch (e) {
    console.warn(`[sitemap] WARNING: could not fetch blog posts (${e.message}). Writing routes without blog entries.`);
  }

  const galleryImages = await fetchGalleryImages();
  if (galleryImages.length) console.log(`[sitemap] added ${galleryImages.length} gallery image(s) to /galerie`);

  const publishedPosts = posts.filter((p) => p && p.slug && p.is_published !== false);
  const blogListImages = publishedPosts.map((p) => p.image_url).filter(Boolean);

  const entries = STATIC_ROUTES.map((r) => {
    let images = STATIC_IMAGES[r.loc] || [];
    if (r.loc === '/galerie') images = galleryImages;
    if (r.loc === '/blog') images = blogListImages;
    let lastmod = gitLastmod(r.src);
    if (r.loc === '/blog') lastmod = latest([lastmod, ...publishedPosts.map((p) => dayOf(p.updated_at || p.created_at))]);
    return { loc: r.loc, changefreq: r.changefreq, priority: r.priority, lastmod, images };
  });

  for (const p of publishedPosts) {
    const lastmod = dayOf(p.updated_at || p.created_at);
    const images = [p.image_url, ...(p.gallery_images || [])].filter(Boolean);
    entries.push({ loc: `/blog/${p.slug}`, lastmod, changefreq: 'monthly', priority: '0.6', images });
  }

  const totalImages = entries.reduce((n, e) => n + (e.images ? new Set(e.images).size : 0), 0);

  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n' +
    '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
    entries.map(urlXml).join('\n') +
    '\n</urlset>\n';

  const out = path.join(__dirname, '..', 'public', 'sitemap.xml');
  fs.writeFileSync(out, xml, 'utf8');
  console.log(
    `[sitemap] wrote ${entries.length} URLs (${publishedPosts.length} blog) with ~${totalImages} image tag(s) -> public/sitemap.xml`
  );

  // llms.txt (plain markdown for AI crawlers). Keep the committed file if the API was unreachable.
  if (publishedPosts.length) {
    const oneLine = (t) => (t || '').replace(/\s+/g, ' ').trim();
    const llms = [
      '# Léomentia Event — Wedding planner à Valenciennes (Hauts-de-France)',
      '',
      '> Léomentia Event accompagne les futurs mariés des Hauts-de-France (Valenciennes, Lille, Douai, Cambrai, Maubeuge, Dunkerque, Arras, Amiens, Saint-Quentin ; Nord, Pas-de-Calais, Aisne, Somme, Oise) : organisation complète, organisation partielle & scénographie, coordination jour J et accompagnement sur mesure. Également, sur devis : événements privés (anniversaires, baptêmes, baby showers, départs en retraite, fiançailles).',
      '> Accompagnements à partir de 1 200 € (coordination jour J) ; appel découverte offert de 20 minutes, sans engagement. Contact : 06 61 86 51 55 · contact@leomentia-event.fr.',
      '',
      '## Pages principales',
      '',
      `- [Accueil](${SITE_URL}/) : présentation, FAQ et zone d'intervention.`,
      `- [À propos](${SITE_URL}/a-propos) : parcours de Virginie (ancienne opticienne, expérience terrain 2019-2021, formation Next Step) et ses valeurs.`,
      `- [Services et tarifs](${SITE_URL}/services) : détail des 4 formules, prix de départ et échéances de paiement.`,
      `- [Contact](${SITE_URL}/contact) : formulaire, téléphone, zone d'intervention et réservation de l'appel découverte.`,
      `- [Rétroplanning de mariage offert](${SITE_URL}/retroplanning-mariage) : checklist PDF des étapes d'organisation, de 2 ans avant au jour J, envoyée par email.`,
      `- [Témoignages](${SITE_URL}/temoignages) : avis Google des mariés.`,
      `- [Galerie](${SITE_URL}/galerie) : photos et vidéos de mariages organisés.`,
      '',
      '## Articles du blog',
      '',
      ...publishedPosts.map((p) => `- [${oneLine(p.title)}](${SITE_URL}/blog/${p.slug}) : ${oneLine(p.meta_description || p.excerpt)}`),
      '',
    ].join('\n');
    fs.writeFileSync(path.join(__dirname, '..', 'public', 'llms.txt'), llms, 'utf8');
    console.log(`[sitemap] wrote public/llms.txt (${publishedPosts.length} articles)`);
  }
}

main().catch((e) => {
  console.warn('[sitemap] WARNING: generation failed (non-fatal):', e.message);
  process.exit(0);
});
