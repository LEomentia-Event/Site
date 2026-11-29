// Shared JSON-LD (schema.org) objects; one <script> per type is rendered by <Seo jsonLd=[...] />.
export const SITE = 'https://leomentia-event.fr';
const BUSINESS_ID = `${SITE}/#business`;
const PERSON_ID = `${SITE}/#virginie`;

export const ADDRESS = {
  street: '39 rue Émile Zola',
  postalCode: '59135',
  city: 'Bellaing',
  full: '39 rue Émile Zola, 59135 Bellaing',
};

export const businessJsonLd = {
  '@context': 'https://schema.org',
  // LocalBusiness explicite (ProfessionalService en est un sous-type) : certains
  // robots ne reconnaissent l'entreprise que sous ce nom.
  '@type': ['LocalBusiness', 'ProfessionalService'],
  '@id': BUSINESS_ID,
  name: 'Léomentia Event',
  description:
    'Wedding planner et designer près de Valenciennes : organisation complète, partielle et coordination jour J de mariage dans les Hauts-de-France.',
  url: `${SITE}/`,
  logo: `${SITE}/icon-512.png`,
  image: `${SITE}/og-image.jpg`,
  telephone: '+33 6 61 86 51 55',
  email: 'contact@leomentia-event.fr',
  priceRange: 'À partir de 1 200 €',
  address: {
    '@type': 'PostalAddress',
    postalCode: ADDRESS.postalCode,
    addressLocality: ADDRESS.city,
    addressRegion: 'Hauts-de-France',
    addressCountry: 'FR',
  },
  areaServed: [
    ...['Valenciennes', 'Bellaing', 'Denain', 'Saint-Amand-les-Eaux', 'Lille', 'Douai', 'Cambrai', 'Maubeuge', 'Dunkerque'].map(
      (name) => ({ '@type': 'City', name })
    ),
    { '@type': 'AdministrativeArea', name: 'Nord' },
    { '@type': 'AdministrativeArea', name: 'Pas-de-Calais' },
    { '@type': 'AdministrativeArea', name: 'Aisne' },
    { '@type': 'AdministrativeArea', name: 'Hauts-de-France' },
  ],
  openingHoursSpecification: [
    {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      opens: '09:00',
      closes: '19:00',
    },
  ],
  founder: { '@id': PERSON_ID },
  // TODO: ajouter l'URL de la fiche Google Business Profile quand elle sera fournie.
  sameAs: [
    'https://www.mariages.net/organisation-mariage/leomentia-event--e412181',
    'https://www.instagram.com/leomentia.event/',
    'https://www.facebook.com/p/L%C3%A9omentia-Event-61583428934990/',
  ],
};

export const personJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  '@id': PERSON_ID,
  name: 'Virginie Bocquelet',
  jobTitle: 'Wedding planner & designer',
  worksFor: { '@id': BUSINESS_ID },
  url: `${SITE}/`,
  image: `${SITE}/images/wedding-planner-valenciennes.webp`,
};

export const personRef = { '@type': 'Person', '@id': PERSON_ID, name: 'Virginie Bocquelet', url: `${SITE}/` };

export const websiteJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${SITE}/#website`,
  url: `${SITE}/`,
  name: 'Léomentia Event',
  inLanguage: 'fr-FR',
  publisher: { '@id': BUSINESS_ID },
};

export const BUSINESS_REF = { '@id': BUSINESS_ID };

const SERVICES = [
  {
    name: 'Organisation complète de mariage',
    description: 'Recherche et coordination de tous les prestataires, gestion du budget et du rétroplanning, design et coordination le jour J.',
  },
  {
    name: 'Organisation partielle & scénographie',
    description: "Organisation de la journée avec les prestataires déjà choisis par les mariés et co-construction de toute la décoration et de la scénographie.",
  },
  {
    name: 'Coordination jour J',
    description: 'Prise en main idéalement 6 mois avant le mariage, puis coordination complète du déroulé et des prestataires le jour J.',
    price: '1200',
  },
  { name: 'Accompagnement sur mesure', description: "Un accompagnement construit selon vos besoins précis, sur devis." },
];

export const servicesJsonLd = SERVICES.map((s) => ({
  '@context': 'https://schema.org',
  '@type': 'Service',
  name: s.name,
  serviceType: 'Organisation de mariage',
  description: s.description,
  provider: { '@id': BUSINESS_ID },
  areaServed: 'Hauts-de-France',
  offers: s.price
    ? { '@type': 'Offer', priceCurrency: 'EUR', price: s.price, description: `À partir de ${Number(s.price).toLocaleString('fr-FR')} €` }
    : { '@type': 'Offer', priceCurrency: 'EUR', description: 'Sur devis personnalisé' },
}));

export const PAYMENT_SCHEDULE = '30 % à la signature, 30 % à mi-parcours et le solde 7 jours avant le jour J.';
