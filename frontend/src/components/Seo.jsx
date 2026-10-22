import { Helmet } from 'react-helmet-async';

const SITE_URL = 'https://leomentia-event.fr';
const DEFAULT_IMAGE = `${SITE_URL}/og-image.jpg`;

export const Seo = ({ title, description, path = '', image = DEFAULT_IMAGE, type = 'website', jsonLd }) => {
  const url = `${SITE_URL}${path}`;
  const img = image?.startsWith('/') ? `${SITE_URL}${image}` : image;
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
      {jsonLd && <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>}
    </Helmet>
  );
};

export default Seo;
