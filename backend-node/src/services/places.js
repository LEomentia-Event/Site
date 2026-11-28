const config = require('../config');

const reviewsCache = { data: null, ts: 0 };
let resolvedPlaceId = config.places.placeId || null;

async function resolvePlaceId() {
  if (resolvedPlaceId) return resolvedPlaceId;
  const resp = await fetch(config.places.searchUrl, {
    method: 'POST',
    headers: {
      'X-Goog-Api-Key': config.places.apiKey,
      'X-Goog-FieldMask': 'places.id,places.displayName',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      textQuery: config.places.query,
      languageCode: 'fr',
      regionCode: 'FR',
      includePureServiceAreaBusinesses: true,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    console.error(`Places searchText error ${resp.status}: ${text.slice(0, 300)}`);
    const err = new Error('Google Places search error');
    err.status = 502;
    throw err;
  }
  const data = await resp.json();
  const places = data.places || [];
  if (!places.length) {
    const err = new Error('Fiche Google introuvable');
    err.status = 404;
    throw err;
  }
  resolvedPlaceId = places[0].id;
  console.log(`Place ID Google résolu : ${resolvedPlaceId}`);
  return resolvedPlaceId;
}

async function fetchPlaceDetails(placeId) {
  const fieldMask = 'id,displayName,rating,userRatingCount,googleMapsUri,reviews';
  const url = new URL(`${config.places.detailsUrl}${placeId}`);
  url.searchParams.set('languageCode', 'fr');
  const resp = await fetch(url, {
    headers: { 'X-Goog-Api-Key': config.places.apiKey, 'X-Goog-FieldMask': fieldMask },
    signal: AbortSignal.timeout(15000),
  });
  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    console.error(`Places details error ${resp.status}: ${text.slice(0, 300)}`);
    const err = new Error('Google Places details error');
    err.status = 502;
    throw err;
  }
  return resp.json();
}

function normalizeReviews(p) {
  const reviews = (p.reviews || []).map((rv) => {
    const author = rv.authorAttribution || {};
    const text = rv.text || rv.originalText || {};
    return {
      author_name: author.displayName || 'Utilisateur Google',
      author_photo: author.photoUri,
      author_uri: author.uri,
      rating: rv.rating,
      text: text.text || '',
      relative_time: rv.relativePublishTimeDescription,
      google_maps_uri: rv.googleMapsUri,
    };
  });
  return {
    place_id: p.id,
    business_name: (p.displayName || {}).text,
    rating: p.rating,
    total_ratings: p.userRatingCount || 0,
    google_maps_uri: p.googleMapsUri,
    reviews,
  };
}

async function getGoogleReviews({ refresh, getManualReviews }) {
  if (config.places.apiKey) {
    const now = Date.now();
    if (!refresh && reviewsCache.data && now - reviewsCache.ts < config.places.cacheTtlMs) {
      return { configured: true, source: 'live', cached: true, ...reviewsCache.data };
    }
    try {
      const placeId = await resolvePlaceId();
      const details = await fetchPlaceDetails(placeId);
      const data = normalizeReviews(details);
      reviewsCache.data = data;
      reviewsCache.ts = now;
      return { configured: true, source: 'live', cached: false, ...data };
    } catch (e) {
      if (reviewsCache.data) {
        return { configured: true, source: 'live', cached: true, ...reviewsCache.data };
      }
      // tombe en repli vers les avis manuels ci-dessous
    }
  }
  const manual = await getManualReviews();
  if (manual && manual.reviews && manual.reviews.length) {
    return { configured: true, source: 'manual', ...manual };
  }
  return { configured: false, reviews: [] };
}

module.exports = { getGoogleReviews };
