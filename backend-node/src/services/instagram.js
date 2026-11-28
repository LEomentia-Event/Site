function instagramCode(url) {
  const m = /instagram\.com\/(?:[^/]+\/)?(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/.exec(url || '');
  return m ? m[1] : null;
}

async function fetchInstagramCaption(url) {
  const code = instagramCode(url);
  if (!code) return '';
  try {
    const apiUrl = new URL('https://www.instagram.com/api/v1/oembed/');
    apiUrl.searchParams.set('url', `https://www.instagram.com/p/${code}/`);
    const r = await fetch(apiUrl, { signal: AbortSignal.timeout(15000) });
    if (r.ok) {
      const data = await r.json();
      return data.title || '';
    }
  } catch (e) {
    console.warn(`Instagram oEmbed a échoué : ${e}`);
  }
  return '';
}

module.exports = { instagramCode, fetchInstagramCaption };
