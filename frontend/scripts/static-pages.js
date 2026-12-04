/* Génération statique des pages SANS navigateur (pour les hébergements sans Chrome, ex. Hostinger).

   Pour chaque page du site et chaque article publié, écrit build/<route>/index.html avec :
   - le <head> propre à la page : title, description, canonical, Open Graph, Twitter, JSON-LD ;
   - le contenu textuel de la page dans le HTML (articles complets + FAQ, services, avis,
     coordonnées…), lisible par Google ET par les robots des IA qui n'exécutent pas le
     JavaScript (ChatGPT, Claude, Perplexity…).

   Pour les visiteurs, ce contenu statique est retiré avant affichage par un petit script
   inline, puis l'application React s'affiche normalement (pas d'hydratation : #root reste vide).

   Les titres/descriptions sont lus dans le code des pages (<Seo title="…" …>) et les données
   structurées dans src/lib/schema.js et src/components/HomeFaq.jsx : rien à maintenir en double.
   Les données dynamiques (articles, avis, albums) viennent de l'API (REACT_APP_BACKEND_URL).
   Ne fait jamais échouer le build : en cas de souci, la page concernée garde le rendu classique. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const BUILD = path.join(ROOT, 'build');
const SRC = path.join(ROOT, 'src');
const SITE = 'https://leomentia-event.fr';
const API = (process.env.REACT_APP_BACKEND_URL || '').replace(/\/+$/, '');

// Script en ligne qui retire la version statique des pages (seul script en ligne
// du site) : son empreinte sha256 est autorisée dans la CSP.
const INLINE_SCRIPT =
  "(function(){var s=document.getElementById('seo-static');if(s)s.remove();" +
  "document.querySelectorAll('[data-prerender]').forEach(function(e){e.remove()})})()";

// CSP : false = mode « rapport seulement » (les violations s'affichent dans la
// console du navigateur sans rien bloquer) ; true = politique appliquée.
const CSP_ENFORCE = false;

function cspHeader() {
  const apiOrigin = API ? new URL(API).origin : '';
  const hash = crypto.createHash('sha256').update(INLINE_SCRIPT).digest('base64');
  const ga = 'https://www.googletagmanager.com';
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'sha256-${hash}' ${ga}`,
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self' data:",
    `img-src 'self' data: blob: https://drive.google.com https://*.googleusercontent.com ${ga} https://*.google-analytics.com https://*.cdninstagram.com https://*.instagram.com`,
    `connect-src 'self' ${apiOrigin} https://*.google-analytics.com https://*.analytics.google.com ${ga}`,
    `media-src 'self' blob: ${apiOrigin} https://drive.google.com`,
    'frame-src https://calendly.com https://drive.google.com https://www.instagram.com',
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    'upgrade-insecure-requests',
  ];
  return directives.join('; ').replace(/\s+/g, ' ');
}

const PAGES = [
  { route: '/', file: 'HomePage.jsx' },
  { route: '/a-propos', file: 'AboutPage.jsx' },
  { route: '/services', file: 'ServicesPage.jsx' },
  { route: '/galerie', file: 'GalleryPage.jsx' },
  { route: '/temoignages', file: 'TestimonialsPage.jsx' },
  { route: '/blog', file: 'BlogPage.jsx' },
  { route: '/contact', file: 'ContactPage.jsx' },
  { route: '/retroplanning-mariage', file: 'GuidePage.jsx' },
  { route: '/politique-de-confidentialite', file: 'PrivacyPage.jsx' },
  { route: '/mentions-legales', file: 'LegalPage.jsx' },
];

const NAV = [
  ['/', 'Accueil'],
  ['/a-propos', 'À propos'],
  ['/services', 'Services et tarifs'],
  ['/galerie', 'Galerie'],
  ['/temoignages', 'Avis clients'],
  ['/blog', 'Journal'],
  ['/contact', 'Contact'],
];

// ---------- utilitaires ----------
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const abs = (u) => (!u ? u : u.startsWith('/') ? SITE + u : u);
// "</script>" dans un JSON-LD casserait la page : on l'échappe.
const ldScript = (obj) =>
  `<script type="application/ld+json" data-prerender>${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

async function getJson(p) {
  if (!API) return null;
  try {
    const r = await fetch(`${API}${p}`, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } catch (e) {
    console.warn(`[static] API ${p} indisponible (${e.message}) — section ignorée.`);
    return null;
  }
}

/** Lit title/description d'un <Seo …> à valeurs littérales dans le fichier de la page. */
function readSeoProps(file) {
  const code = fs.readFileSync(path.join(SRC, 'pages', file), 'utf8');
  const block = code.slice(code.indexOf('<Seo'), code.indexOf('/>', code.indexOf('<Seo')));
  const prop = (name) => {
    const m = new RegExp(`${name}=(?:"([^"]*)"|'([^']*)'|\\{\`([^\`]*)\`\\})`).exec(block);
    return m ? m[1] ?? m[2] ?? m[3] : null;
  };
  return { title: prop('title'), description: prop('description') };
}

/** Charge src/lib/schema.js (module ES sans JSX) tel quel. */
async function loadSchema() {
  const tmp = path.join(BUILD, '.schema-tmp.mjs');
  fs.copyFileSync(path.join(SRC, 'lib', 'schema.js'), tmp);
  try {
    return await import(pathToFileURL(tmp).href);
  } finally {
    fs.unlinkSync(tmp);
  }
}

/** Extrait le tableau HOME_FAQ de HomeFaq.jsx (données pures, sans JSX). */
function loadHomeFaq() {
  const code = fs.readFileSync(path.join(SRC, 'components', 'HomeFaq.jsx'), 'utf8');
  const start = code.indexOf('[', code.indexOf('export const HOME_FAQ'));
  let depth = 0;
  let end = start;
  for (; end < code.length; end += 1) {
    if (code[end] === '[') depth += 1;
    if (code[end] === ']') depth -= 1;
    if (depth === 0) break;
  }
  return vm.runInNewContext(`(${code.slice(start, end + 1)})`);
}

// ---------- gabarit ----------
function buildHtml(template, { title, description, url, image, type = 'website', jsonLd = [], body }) {
  let html = template;
  const setMeta = (attr, key, value) => {
    const re = new RegExp(`(<meta data-static ${attr}="${key}" content=")[^"]*(")`);
    html = re.test(html)
      ? html.replace(re, `$1${esc(value)}$2`)
      : html.replace('</head>', `<meta data-static ${attr}="${key}" content="${esc(value)}" />\n</head>`);
  };
  html = html.replace(/<title data-static>[^<]*<\/title>/, `<title data-static>${esc(title)}</title>`);
  setMeta('name', 'description', description);
  setMeta('property', 'og:type', type);
  setMeta('property', 'og:title', title);
  setMeta('property', 'og:description', description);
  setMeta('property', 'og:url', url);
  setMeta('property', 'og:image', abs(image) || `${SITE}/og-image.jpg`);
  setMeta('name', 'twitter:title', title);
  setMeta('name', 'twitter:description', description);
  setMeta('name', 'twitter:image', abs(image) || `${SITE}/og-image.jpg`);
  const extraHead = [`<link rel="canonical" href="${esc(url)}" data-prerender />`, ...jsonLd.map(ldScript)].join('\n');
  html = html.replace('</head>', `${extraHead}\n</head>`);

  const staticBlock =
    `<div id="seo-static">${body}</div>\n` +
    // Retiré immédiatement pour les visiteurs (le script s'exécute avant l'affichage) ;
    // React affiche ensuite la vraie page et remet ses propres balises <head>.
    `<script>${INLINE_SCRIPT}</script>`;
  return html.replace('<div id="root"></div>', `<div id="root"></div>\n${staticBlock}`);
}

function layout(main, business) {
  const nav = NAV.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join(' · ');
  const a = business?.address || {};
  const footer =
    `<footer><p><strong>Léomentia Event</strong> — Wedding planner &amp; designer à Valenciennes (Hauts-de-France).</p>` +
    `<p>${esc([a.streetAddress, a.postalCode, a.addressLocality].filter(Boolean).join(', '))}` +
    ` · Tél. ${esc(business?.telephone || '')} · ${esc(business?.email || '')}</p></footer>`;
  return `<header><nav>${nav}</nav></header><main>${main}</main>${footer}`;
}

const faqHtml = (items, heading = 'Questions fréquentes') =>
  items.length
    ? `<section><h2>${esc(heading)}</h2>${items
        .map((f) => `<h3>${esc(f.question)}</h3><p>${esc(f.answer)}</p>`)
        .join('')}</section>`
    : '';

function write(route, html) {
  const dir = route === '/' ? BUILD : path.join(BUILD, route);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
}

// ---------- génération ----------
async function run() {
  const templatePath = path.join(BUILD, 'index.html');
  if (!fs.existsSync(templatePath)) {
    console.warn('[static] build/index.html absent — génération ignorée.');
    return;
  }
  // Gabarit "propre" : on retire le script de l'éditeur visuel Emergent, inutile hors Emergent.
  const template = fs
    .readFileSync(templatePath, 'utf8')
    .replace(/<script[^>]+src="https:\/\/assets\.emergent\.sh\/[^"]*"[^>]*><\/script>\s*/g, '');
  // Coquille de l'application pour les adresses non pré-générées (admin, nouveaux articles…).
  fs.writeFileSync(path.join(BUILD, 'app.html'), template, 'utf8');

  const schema = await loadSchema();
  const homeFaq = loadHomeFaq();
  let business = schema.businessJsonLd;
  const [posts, reviews, drive] = await Promise.all([
    getJson('/api/blog'),
    getJson('/api/google-reviews'),
    getJson('/api/drive/albums'),
  ]);
  // Adresse Google Maps officielle de la fiche (fournie par l'API Google) : ajoutée à sameAs.
  if (reviews && reviews.google_maps_uri) {
    // On ne garde que l'identifiant de la fiche (cid), sans les paramètres de suivi.
    let uri = reviews.google_maps_uri;
    try {
      const u = new URL(uri);
      const cid = u.searchParams.get('cid');
      if (cid) uri = `https://maps.google.com/?cid=${cid}`;
    } catch {}
    business = { ...business, sameAs: [...new Set([...(business.sameAs || []), uri])] };
  }
  const published = (posts || []).filter((p) => p.is_published !== false);
  const articleLinks = published
    .map((p) => `<li><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a> — ${esc(p.excerpt || '')}</li>`)
    .join('');

  const servicesHtml =
    `<section><h2>Mes accompagnements</h2>` +
    (schema.servicesJsonLd || [])
      .map((s) => `<h3>${esc(s.name)}</h3><p>${esc(s.description)} ${esc(s.offers?.description || '')}.</p>`)
      .join('') +
    (schema.PAYMENT_SCHEDULE ? `<p>Échéancier de paiement : ${esc(schema.PAYMENT_SCHEDULE)}</p>` : '') +
    `<p>Appel découverte gratuit pour parler de votre projet : <a href="/contact">contact</a>.</p></section>`;

  const reviewsHtml =
    reviews && reviews.reviews && reviews.reviews.length
      ? `<section><h2>Avis Google${reviews.rating ? ` — ${esc(reviews.rating)}/5 (${esc(reviews.total_ratings)} avis)` : ''}</h2>` +
        reviews.reviews
          .map((r) => `<blockquote><p>${esc(r.text)}</p><footer>${esc(r.author_name)} — ${esc(r.rating)}/5</footer></blockquote>`)
          .join('') +
        `</section>`
      : '';

  const bodies = {
    '/': (p) =>
      `<h1>${esc(p.title)}</h1><p>${esc(business.description)}</p>${servicesHtml}${reviewsHtml}` +
      faqHtml(homeFaq) +
      (articleLinks ? `<section><h2>Derniers articles du journal</h2><ul>${articleLinks}</ul></section>` : ''),
    '/services': (p) =>
      `<h1>${esc(p.title)}</h1><p>${esc(p.description)}</p>${servicesHtml}${faqHtml(homeFaq)}` +
      '<section><h2>Pour vous aider à choisir</h2><ul>' +
      '<li><a href="/blog/cout-wedding-planner">Combien coûte un wedding planner ? Tarifs et formules comparés</a></li>' +
      '<li><a href="/blog/coordination-jour-j-proche-ou-professionnelle">Coordination du jour J : un proche ou une professionnelle ?</a></li>' +
      '<li><a href="/blog/fiancailles-par-ou-commencer-mariage">Fiancés : par où commencer l\'organisation de votre mariage ?</a></li>' +
      '<li><a href="/retroplanning-mariage">Le rétroplanning de mariage offert (PDF)</a></li></ul></section>',
    '/galerie': (p) =>
      `<h1>${esc(p.title)}</h1><p>${esc(p.description)}</p>` +
      (drive && drive.albums && drive.albums.length
        ? `<section><h2>Mes univers de mariage</h2><ul>${drive.albums
            .map((a) => `<li>${esc(a.name)} — ${a.count || 0} photo(s)${a.video_count ? `, ${a.video_count} vidéo(s)` : ''}</li>`)
            .join('')}</ul></section>`
        : ''),
    '/a-propos': () =>
      `<h1>${esc(schema.ABOUT.title)}</h1>` +
      schema.ABOUT.paragraphs
        .map((t) => `<p>${esc(t).replace('{formation}', `<a href="${schema.ABOUT.formation.href}">${esc(schema.ABOUT.formation.label)}</a>`)}</p>`)
        .join('') +
      `<p><em>${esc(schema.ABOUT.signature)}</em></p>` +
      `<section><h2>Mes valeurs</h2>${schema.ABOUT.values.map((v) => `<h3>${esc(v.title)}</h3><p>${esc(v.description)}</p>`).join('')}</section>` +
      '<p><a href="/contact">Me contacter</a> · <a href="/services">Mes formules</a></p>',
    '/temoignages': (p) => `<h1>${esc(p.title)}</h1><p>${esc(p.description)}</p>${reviewsHtml}`,
    '/blog': (p) => `<h1>${esc(p.title)}</h1><p>${esc(p.description)}</p>${articleLinks ? `<ul>${articleLinks}</ul>` : ''}`,
  };
  // homeFaqJsonLd vit dans HomeFaq.jsx (fichier JSX) : on le reconstruit à l'identique.
  const homeFaqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: homeFaq.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
  };
  const jsonLdFor = {
    '/': [business, schema.personJsonLd, schema.websiteJsonLd, homeFaqJsonLd].filter(Boolean),
    '/services': [...(schema.servicesJsonLd || []), homeFaqJsonLd],
    '/a-propos': [schema.aboutPageJsonLd, schema.personJsonLd].filter(Boolean),
  };

  let count = 0;
  for (const page of PAGES) {
    try {
      const props = readSeoProps(page.file);
      if (!props.title || !props.description) throw new Error('titre/description introuvables');
      const body = (bodies[page.route] || ((p) => `<h1>${esc(p.title)}</h1><p>${esc(p.description)}</p>`))(props);
      const html = buildHtml(template, {
        ...props,
        url: `${SITE}${page.route === '/' ? '/' : page.route}`,
        jsonLd: jsonLdFor[page.route] || [],
        body: layout(body, business),
      });
      write(page.route, html);
      count += 1;
    } catch (e) {
      console.warn(`[static] ${page.route} ignorée : ${e.message}`);
    }
  }

  // « À lire aussi » : 3 articles, ceux de la même catégorie d'abord (même règle que RelatedPosts.jsx).
  const relatedFor = (post) =>
    published
      .filter((p) => p.slug !== post.slug)
      .map((p, i) => ({ p, score: (p.category && p.category === post.category ? 0 : 1) * 1000 + i }))
      .sort((a, b) => a.score - b.score)
      .slice(0, 3)
      .map(({ p }) => p);

  for (const post of published) {
    try {
      const url = `${SITE}/blog/${post.slug}`;
      const faq = (post.faq || []).filter((f) => f.question && f.answer);
      const image = abs(post.image_url);
      const jsonLd = [
        {
          '@context': 'https://schema.org',
          '@type': 'Article',
          headline: post.title,
          description: post.meta_description || post.excerpt,
          image,
          datePublished: post.created_at,
          dateModified: post.updated_at || post.created_at,
          inLanguage: 'fr-FR',
          mainEntityOfPage: url,
          ...(post.focus_keyword ? { keywords: post.focus_keyword } : {}),
          author: { ...schema.personRef, jobTitle: 'Wedding Planner & Designer' },
          publisher: {
            ...schema.BUSINESS_REF,
            '@type': 'Organization',
            name: 'Léomentia Event',
            url: SITE,
            logo: { '@type': 'ImageObject', url: `${SITE}/icon-512.png` },
          },
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Accueil', item: SITE },
            { '@type': 'ListItem', position: 2, name: 'Journal', item: `${SITE}/blog` },
            { '@type': 'ListItem', position: 3, name: post.title, item: url },
          ],
        },
        ...(faq.length
          ? [
              {
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
              },
            ]
          : []),
      ];
      const date = String(post.created_at || '').slice(0, 10);
      const updated = String(post.updated_at || '').slice(0, 10);
      const related = relatedFor(post);
      const body =
        `<article><h1>${esc(post.title)}</h1>` +
        `<p>Par Virginie, wedding planner — Léomentia Event${date ? ` · ${esc(date)}` : ''}${
          updated && updated !== date ? ` · mis à jour le ${esc(updated)}` : ''
        }</p>` +
        (post.excerpt ? `<p><strong>${esc(post.excerpt)}</strong></p>` : '') +
        (post.content || '') + // HTML de l'article tel qu'enregistré en base
        faqHtml(faq) +
        `</article>` +
        (related.length
          ? `<section><h2>À lire aussi</h2><ul>${related
              .map((r) => `<li><a href="/blog/${esc(r.slug)}">${esc(r.title)}</a></li>`)
              .join('')}</ul></section>`
          : '') +
        `<p><a href="/blog">Tous les articles</a> · <a href="/services">Mes formules</a> · <a href="/retroplanning-mariage">Rétroplanning offert</a> · <a href="/contact">Discutons de votre mariage</a></p>`;
      write(
        `/blog/${post.slug}`,
        buildHtml(template, {
          title: `${post.title} — Léomentia Event`,
          description: post.meta_description || post.excerpt || '',
          url,
          image,
          type: 'article',
          jsonLd,
          body: layout(body, business),
        })
      );
      count += 1;
    } catch (e) {
      console.warn(`[static] article ${post.slug} ignoré : ${e.message}`);
    }
  }

  // Réécritures Apache/LiteSpeed : /contact -> contact/index.html (sans redirection vers
  // /contact/), sinon coquille de l'application pour les autres adresses.
  fs.writeFileSync(
    path.join(BUILD, '.htaccess'),
    [
      'DirectorySlash Off',
      'DirectoryIndex index.html',
      // Adresse inconnue : vrai code 404, avec l'application qui affiche la page « introuvable ».
      'ErrorDocument 404 /app.html',
      '<IfModule mod_headers.c>',
      // En-têtes de sécurité (audit du 04/12/2026).
      '  Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"',
      '  Header always set X-Content-Type-Options "nosniff"',
      '  Header always set X-Frame-Options "DENY"',
      '  Header always set Referrer-Policy "strict-origin-when-cross-origin"',
      '  Header always set Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()"',
      `  Header always set ${CSP_ENFORCE ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only'} "${cspHeader()}"`,
      '  <FilesMatch "\\.html$">',
      '    Header set Link "</llms.txt>; rel=describedby; type=text/plain"',
      '  </FilesMatch>',
      '</IfModule>',
      '<IfModule mod_rewrite.c>',
      '  RewriteEngine On',
      '  RewriteBase /',
      '  RewriteCond %{REQUEST_FILENAME} -d',
      '  RewriteCond %{REQUEST_FILENAME}/index.html -f',
      '  RewriteRule ^(.+?)/?$ $1/index.html [L]',
      '  RewriteRule ^(index|app)\\.html$ - [L]',
      // Routes de l'application sans page statique : l'admin, et un article publié
      // depuis le dernier build (sa page statique arrivera au build suivant).
      '  RewriteCond %{REQUEST_FILENAME} !-f',
      '  RewriteCond %{REQUEST_FILENAME} !-d',
      '  RewriteRule ^(admin|blog/[^/.]+)/?$ /app.html [L]',
      '</IfModule>',
      '',
    ].join('\n'),
    'utf8'
  );

  console.log(`[static] OK — ${count} page(s) statique(s) générée(s) (${published.length} article(s)).`);
}

module.exports = { run };

if (require.main === module) {
  run().catch((e) => {
    console.warn('[static] génération interrompue :', e.message);
  });
}
