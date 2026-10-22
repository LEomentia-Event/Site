/* Static prerendering for the CRA build.
   Serves the build/ folder, renders each route with headless Chrome,
   and writes a static build/<route>/index.html (full HTML incl. <head> meta).
   IMPORTANT: this step is required for SEO. It fails the build (exit 1) with a
   clear message if Chrome is missing or any route cannot be prerendered, so a
   degraded (CSR-only) deploy never ships silently. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');

const BUILD_DIR = path.join(__dirname, '..', 'build');
const PORT = 45678;

const ROUTES = [
  '/',
  '/services',
  '/galerie',
  '/temoignages',
  '/blog',
  '/contact',
  '/politique-de-confidentialite',
  '/mentions-legales',
];

// Blog articles listed in the freshly generated sitemap are prerendered too.
try {
  const xml = fs.readFileSync(path.join(__dirname, '..', 'public', 'sitemap.xml'), 'utf8');
  for (const m of xml.matchAll(/<loc>https?:\/\/[^/<]+(\/blog\/[^<]+)<\/loc>/g)) ROUTES.push(m[1]);
} catch (e) {}

const MIME = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain',
  '.map': 'application/json',
};

function findChrome() {
  const candidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) return c;
    } catch (e) {}
  }
  return null;
}

function startServer() {
  // Pristine CRA shell, cached before any route overwrites build/index.html.
  const shell = fs.readFileSync(path.join(BUILD_DIR, 'index.html'));
  const sendShell = (res) => {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(shell);
  };
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent(req.url.split('?')[0]);
      const filePath = path.join(BUILD_DIR, urlPath);
      if (urlPath === '/' || !path.extname(filePath)) return sendShell(res);
      fs.readFile(filePath, (err, data) => {
        if (err) return sendShell(res);
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(PORT, () => resolve(server));
  });
}

async function run() {
  const chrome = findChrome();
  if (!chrome) {
    console.error(
      '\n[prerender] FATAL: no Chrome/Chromium binary found.\n' +
      '  SEO prerendering cannot run, which would ship a CSR-only build with empty <head> meta.\n' +
      '  Install Google Chrome / Chromium in the build environment, or set PUPPETEER_EXECUTABLE_PATH\n' +
      '  to its path. Checked: PUPPETEER_EXECUTABLE_PATH, /usr/bin/google-chrome(-stable), /usr/bin/chromium(-browser).\n'
    );
    process.exit(1);
  }
  if (!fs.existsSync(path.join(BUILD_DIR, 'index.html'))) {
    console.error('[prerender] FATAL: build/index.html missing — run the build before prerender.');
    process.exit(1);
  }

  const server = await startServer();
  const failed = [];
  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: chrome,
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });

    for (const route of ROUTES) {
      const page = await browser.newPage();
      try {
        await page.goto(`http://localhost:${PORT}${route}`, {
          waitUntil: 'networkidle0',
          timeout: 30000,
        });
        await page.evaluate(() => new Promise((r) => setTimeout(r, 600)));
        // Keep only Helmet's per-page head tags (drop static duplicates from index.html).
        await page.evaluate(() => {
          const head = document.head;
          const titles = [...head.querySelectorAll('title')];
          const keep = titles.find((t) => t.textContent === document.title) || titles[0];
          titles.forEach((t) => t !== keep && t.remove());
          // Helmet appends its tags last: keep the last tag per key, drop earlier static ones.
          const seen = new Set();
          [...head.querySelectorAll('meta[name], meta[property], link[rel="canonical"]')].reverse().forEach((el) => {
            const key = `${el.tagName}:${el.getAttribute('name') || el.getAttribute('property') || el.getAttribute('rel')}`;
            if (seen.has(key)) el.remove();
            else seen.add(key);
          });
        });
        let html = await page.content();
        html = '<!DOCTYPE html>\n' + html.replace(/^<!DOCTYPE html>/i, '');

        const outDir =
          route === '/' ? BUILD_DIR : path.join(BUILD_DIR, route);
        fs.mkdirSync(outDir, { recursive: true });
        fs.writeFileSync(path.join(outDir, 'index.html'), html, 'utf8');
        console.log(`[prerender] ${route} -> ${path.relative(BUILD_DIR, path.join(outDir, 'index.html'))}`);
      } catch (e) {
        failed.push({ route, message: e.message });
        console.error(`[prerender] Failed ${route}: ${e.message}`);
      } finally {
        await page.close();
      }
    }
  } finally {
    if (browser) await browser.close();
    server.close();
  }

  if (failed.length) {
    console.error(
      `\n[prerender] FATAL: ${failed.length}/${ROUTES.length} route(s) failed to prerender:\n` +
      failed.map((f) => `  - ${f.route}: ${f.message}`).join('\n') + '\n'
    );
    process.exit(1);
  }
  console.log(`[prerender] OK — ${ROUTES.length} routes prerendered.`);
}

run().catch((e) => {
  console.error('[prerender] FATAL: prerender crashed:', e.message);
  process.exit(1);
});
