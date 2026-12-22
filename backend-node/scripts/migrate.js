// Exécuté à chaque déploiement (script de build "migrate" sur Hostinger) :
// 1. crée les tables si elles n'existent pas (idempotent) ;
// 2. importe le contenu exporté d'Emergent (content_snapshot.json : articles de
//    blog, couvertures et ordre des albums), UNE SEULE FOIS par version du
//    fichier — équivalent de import_content_snapshot() de l'ancien backend
//    Python. Les modifications faites ensuite dans l'admin ne sont donc pas
//    écrasées aux déploiements suivants, sauf si le fichier d'export change.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pool } = require('../src/db');

async function createTables() {
  const raw = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
  // Retire les lignes de commentaire AVANT de découper par ';', sinon un
  // commentaire placé au-dessus d'un CREATE TABLE fait rejeter tout le bloc.
  const statements = raw
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  for (const stmt of statements) {
    await pool.query(stmt);
  }
  console.log(`Tables : ${statements.length} instructions exécutées.`);
  await addMissingColumns();
}

// Colonnes ajoutées après la création initiale des tables (CREATE TABLE IF NOT
// EXISTS ne les ajoute pas à une table existante).
const EXTRA_COLUMNS = [
  { table: 'contacts', column: 'source', ddl: 'VARCHAR(120) NULL AFTER guest_count' },
];

async function addMissingColumns() {
  for (const { table, column, ddl } of EXTRA_COLUMNS) {
    const [rows] = await pool.query(
      'SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?',
      [table, column]
    );
    if (!rows.length) {
      await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${ddl}`);
      console.log(`Colonne ajoutée : ${table}.${column}`);
    }
  }
}

// Emplacements possibles de l'export, du plus spécifique au plus général.
const SNAPSHOT_CANDIDATES = [
  path.join(__dirname, '..', 'data', 'content_snapshot.json'),
  path.join(__dirname, '..', '..', 'backend', 'content_snapshot.json'),
];

function toMysqlDate(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

async function getSetting(key) {
  const [rows] = await pool.query('SELECT value FROM settings WHERE `key` = ? LIMIT 1', [key]);
  if (!rows.length) return null;
  const v = rows[0].value;
  return typeof v === 'string' ? JSON.parse(v) : v;
}

async function setSetting(key, value) {
  await pool.query(
    'INSERT INTO settings (`key`, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)',
    [key, JSON.stringify(value)]
  );
}

async function importSnapshot() {
  const file = SNAPSHOT_CANDIDATES.find((p) => fs.existsSync(p));
  if (!file) {
    console.log('Import de contenu : aucun content_snapshot.json trouvé, étape ignorée.');
    return;
  }
  const raw = fs.readFileSync(file);
  const version = crypto.createHash('sha256').update(raw).digest('hex');
  const current = await getSetting('content_snapshot');
  if (current && current.version === version) {
    console.log('Import de contenu : déjà importé (même version), rien à faire.');
    return;
  }

  const data = JSON.parse(raw.toString('utf8'));
  const posts = data.blog_posts || [];
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Un point "showcase" ne peut appartenir qu'à un article : on libère ceux
    // que l'export attribue, s'ils sont tenus par un article hors export.
    const claimed = posts.map((p) => p.showcase_hotspot).filter(Boolean);
    const slugs = posts.map((p) => p.slug);
    if (claimed.length) {
      await conn.query(
        'UPDATE blog_posts SET showcase_hotspot = NULL WHERE showcase_hotspot IN (?) AND slug NOT IN (?)',
        [claimed, slugs.length ? slugs : ['']]
      );
      // Et entre articles de l'export, on libère d'abord pour éviter un
      // conflit d'unicité temporaire pendant les mises à jour successives.
      await conn.query('UPDATE blog_posts SET showcase_hotspot = NULL WHERE slug IN (?)', [slugs]);
    }

    for (const p of posts) {
      const row = {
        id: p.id || crypto.randomUUID(),
        title: p.title,
        slug: p.slug,
        excerpt: p.excerpt || '',
        content: p.content || '',
        image_url: p.image_url || null,
        category: p.category || 'Conseils',
        author: p.author || 'Virginie',
        is_published: p.is_published === false ? 0 : 1,
        post_type: p.post_type || 'article',
        couple_names: p.couple_names || null,
        location: p.location || null,
        venue: p.venue || null,
        event_date: p.event_date || null,
        prestations: JSON.stringify(p.prestations || []),
        gallery_images: JSON.stringify(p.gallery_images || []),
        drive_folder_id: p.drive_folder_id || null,
        meta_description: p.meta_description || null,
        focus_keyword: p.focus_keyword || null,
        faq: JSON.stringify(p.faq || []),
        instagram_url: p.instagram_url || null,
        showcase_hotspot: p.showcase_hotspot || null,
        created_at: toMysqlDate(p.created_at) || toMysqlDate(new Date().toISOString()),
        updated_at: toMysqlDate(p.updated_at),
      };
      const cols = Object.keys(row);
      const updates = cols.filter((c) => c !== 'id' && c !== 'slug').map((c) => `${c} = VALUES(${c})`);
      await conn.query(
        `INSERT INTO blog_posts (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})
         ON DUPLICATE KEY UPDATE ${updates.join(', ')}`,
        cols.map((c) => row[c])
      );
    }

    for (const c of data.album_covers || []) {
      if (!c.album_id || !c.image_id) continue;
      await conn.query(
        'INSERT INTO album_covers (album_id, image_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE image_id = VALUES(image_id)',
        [c.album_id, c.image_id]
      );
    }
    if (Array.isArray(data.album_order) && data.album_order.length) {
      await conn.query(
        'INSERT INTO settings (`key`, value) VALUES (?, ?) ON DUPLICATE KEY UPDATE value = VALUES(value)',
        ['album_order', JSON.stringify(data.album_order)]
      );
    }
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }

  await setSetting('content_snapshot', { version, imported_at: new Date().toISOString() });
  console.log(
    `Import de contenu : ${posts.length} articles, ${(data.album_covers || []).length} couvertures, ` +
      `ordre de ${(data.album_order || []).length} albums (source : ${path.relative(path.join(__dirname, '..'), file)}).`
  );
}

// Corrections ciblées du contenu des articles (remplacement d'un passage
// précis, appliqué une seule fois). Plus sûr qu'une réimportation complète,
// qui écraserait les retouches faites depuis l'administration.
const CONTENT_PATCHES = [
  {
    id: '2026-11-29-cout-appel-20min',
    slug: 'cout-wedding-planner',
    find: "L'appel découverte est gratuit et sans engagement : il dure 30 à 45 minutes et permet",
    replace: "L'appel découverte est offert et sans engagement : il dure 20 minutes et permet",
  },
  {
    id: '2026-11-29-cout-presence',
    slug: 'cout-wedding-planner',
    find: 'installation et coordination le jour J, présence de 8 h au dernier invité.',
    replace: "installation et coordination le jour J, présence des préparatifs jusqu'au gâteau.",
  },
  {
    id: '2026-11-29-cout-premiere-idee',
    slug: 'cout-wedding-planner',
    find: "je vous accompagne de la première idée jusqu'au départ du dernier invité.",
    replace: "je vous accompagne de la première idée jusqu'au jour J.",
  },
];

async function applyContentPatches() {
  const done = (await getSetting('content_patches')) || [];
  const applied = [];
  for (const p of CONTENT_PATCHES) {
    if (done.includes(p.id)) continue;
    const [r] = await pool.query(
      'UPDATE blog_posts SET content = REPLACE(content, ?, ?), updated_at = UTC_TIMESTAMP() WHERE slug = ? AND INSTR(content, ?) > 0',
      [p.find, p.replace, p.slug, p.find]
    );
    console.log(`Correction ${p.id} : ${r.affectedRows ? 'appliquée' : 'texte introuvable (déjà modifié ?)'}`);
    applied.push(p.id);
  }
  if (applied.length) await setSetting('content_patches', [...done, ...applied]);
}

// Nouveaux articles publiés par le code : backend-node/content/posts/<slug>.json
// (titre, extrait, méta, FAQ…) + <slug>.html (contenu). Un article n'est créé
// que si son slug n'existe pas encore : les retouches faites ensuite depuis
// l'administration ne sont jamais écrasées.
const POSTS_DIR = path.join(__dirname, '..', 'content', 'posts');

async function publishNewPosts() {
  if (!fs.existsSync(POSTS_DIR)) return;
  const files = fs.readdirSync(POSTS_DIR).filter((f) => f.endsWith('.json')).sort();
  for (const file of files) {
    const meta = JSON.parse(fs.readFileSync(path.join(POSTS_DIR, file), 'utf8'));
    const slug = meta.slug || path.basename(file, '.json');
    const [existing] = await pool.query('SELECT id FROM blog_posts WHERE slug = ? LIMIT 1', [slug]);
    if (existing.length) continue;
    const htmlFile = path.join(POSTS_DIR, `${slug}.html`);
    const content = fs.existsSync(htmlFile) ? fs.readFileSync(htmlFile, 'utf8').trim() : meta.content || '';
    const published = toMysqlDate(meta.published_at || new Date().toISOString());
    await pool.query(
      // IGNORE : deux serveurs peuvent se déployer en même temps sur la même base.
      `INSERT IGNORE INTO blog_posts
        (id, title, slug, excerpt, content, image_url, category, author, is_published, post_type,
         prestations, gallery_images, meta_description, focus_keyword, faq, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'article', '[]', '[]', ?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        meta.title,
        slug,
        meta.excerpt || '',
        content,
        meta.image_url || null,
        meta.category || 'Conseils',
        meta.author || 'Virginie',
        meta.meta_description || null,
        meta.focus_keyword || null,
        JSON.stringify(meta.faq || []),
        published,
        published,
      ]
    );
    console.log(`Nouvel article enregistré : ${slug} (visible à partir du ${published} UTC)`);
  }
}

// Changements de photo de couverture, appliqués seulement si l'article a
// encore l'ancienne photo (une photo choisie depuis l'administration est conservée).
const COVER_UPDATES = [
  {
    slug: 'fiancailles-par-ou-commencer-mariage',
    from: 'https://leomentia-event.fr/images/organisation-mariage-hauts-de-france.webp',
    to: 'https://drive.google.com/thumbnail?id=1gk4bB4R7TRtbvpZ4lJ7VCuma5xraINNy&sz=w2000',
  },
  {
    slug: 'coordination-jour-j-proche-ou-professionnelle',
    from: 'https://leomentia-event.fr/images/service-coordination.webp',
    to: 'https://drive.google.com/thumbnail?id=1GuE11jadBJDLG43qfNB-77bEyt8_MHxh&sz=w2000',
  },
];

async function applyCoverUpdates() {
  for (const c of COVER_UPDATES) {
    const [r] = await pool.query('UPDATE blog_posts SET image_url = ? WHERE slug = ? AND image_url = ?', [c.to, c.slug, c.from]);
    if (r.affectedRows) console.log(`Couverture mise à jour : ${c.slug}`);
  }
}

async function migrate() {
  await createTables();
  await importSnapshot();
  await applyContentPatches();
  await publishNewPosts();
  await applyCoverUpdates();
}

if (require.main === module) {
  migrate()
    .then(() => pool.end())
    .then(() => process.exit(0))
    .catch((e) => {
      console.error('Échec de la migration', e);
      process.exit(1);
    });
}

module.exports = { migrate };
