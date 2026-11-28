const config = require('../config');

/** Notifie IndexNow (Bing, Yandex, Seznam, Naver…) — jamais depuis le domaine de preview. */
async function notifyIndexNow(urls, req) {
  const origin = req.headers['origin'] || req.headers['referer'] || '';
  const host = config.siteUrl.split('://').pop();
  if (!origin.includes(host)) return;
  if (!config.indexNowKey) return;
  const payload = {
    host,
    key: config.indexNowKey,
    keyLocation: `${config.siteUrl}/${config.indexNowKey}.txt`,
    urlList: urls,
  };
  try {
    await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });
  } catch (e) {
    console.warn(`IndexNow a échoué : ${e}`);
  }
}

module.exports = { notifyIndexNow };
