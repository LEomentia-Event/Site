// Google Analytics 4 (GA4), loaded only after explicit visitor consent.
//
// The measurement ID comes from the REACT_APP_GA_MEASUREMENT_ID build-time
// env var (same pattern as REACT_APP_BACKEND_URL — set it in hPanel on the
// frontend Node.js app, then rebuild/redeploy). If it isn't set, analytics
// stays off and nothing is loaded, consent or not.
const GA_MEASUREMENT_ID = process.env.REACT_APP_GA_MEASUREMENT_ID;

let gtagLoaded = false;

const loadGtag = () => {
  if (gtagLoaded || !GA_MEASUREMENT_ID) return;
  gtagLoaded = true;

  window.dataLayer = window.dataLayer || [];
  function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer.push(arguments);
  }
  window.gtag = gtag;

  gtag('js', new Date());
  gtag('config', GA_MEASUREMENT_ID, {
    anonymize_ip: true,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  const script = document.createElement('script');
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
  script.async = true;
  document.head.appendChild(script);
};

// Called with `true` once the visitor accepts (now, or on a later visit
// where their earlier acceptance is still stored). Called with `false` has
// nothing to undo: if consent was never given, the script was never
// injected in the first place — GA never runs before an explicit accept.
export const applyAnalyticsConsent = (accepted) => {
  if (accepted) {
    loadGtag();
  }
};

export const isAnalyticsConfigured = () => Boolean(GA_MEASUREMENT_ID);
