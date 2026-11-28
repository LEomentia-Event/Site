import { useEffect } from 'react';
import { Helmet } from 'react-helmet-async';

const SITE_URL = 'https://leomentia-event.fr';
const DEFAULT_IMAGE = `${SITE_URL}/og-image.jpg`;

export const Seo = ({ title, description, path = '', image = DEFAULT_IMAGE, type = 'website', jsonLd }) => {
  const url = `${SITE_URL}${path}`;
  const img = image?.startsWith('/') ? `${SITE_URL}${image}` : image;

  // Drop index.html fallback tags once page-specific ones are rendered.
  useEffect(() => {
    [...document.head.querySelectorAll('[data-static]')].forEach((el) => {
      const sel = el.tagName === 'TITLE' ? 'title' : ['name', 'property'].map((a) => el.hasAttribute(a) && `meta[${a}="${el.getAttribute(a)}"]`).find(Boolean);
      if (sel && [...document.head.querySelectorAll(sel)].some((o) => !o.hasAttribute('data-static'))) el.remove();
    });
  }, [title, description, url, img]);
  return (
    <Helmet>
      <html lang="fr" />
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />

      <meta property="og:type" content={type} />
      <meta property="og:site_name" content="Léomentia Event" />
      <meta property="og:locale" content="fr_FR" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="og:image" content={img} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={img} />
      {(Array.isArray(jsonLd) ? jsonLd : jsonLd ? [jsonLd] : []).map((item, i) => (
        <script key={`${item['@type']}-${i}`} type="application/ld+json">{JSON.stringify(item)}</script>
      ))}
    </Helmet>
  );
};

export default Seo;
