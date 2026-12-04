// Shared JSON-LD (schema.org) objects; one <script> per type is rendered by <Seo jsonLd=[...] />.
export const SITE = 'https://leomentia-event.fr';
const BUSINESS_ID = `${SITE}/#business`;
// Fiche Google Business Profile de Léomentia Event (adresse Maps officielle,
// identique au lien de partage https://share.google/NLl5UydJUTzpJiWUz).
export const GOOGLE_PROFILE_URL = 'https://maps.google.com/?cid=891663846483735615';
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
    ...['Valenciennes', 'Bellaing', 'Denain', 'Saint-Amand-les-Eaux', 'Lille', 'Douai', 'Cambrai', 'Maubeuge', 'Dunkerque', 'Arras', 'Amiens', 'Saint-Quentin'].map(
      (name) => ({ '@type': 'City', name })
    ),
    { '@type': 'AdministrativeArea', name: 'Nord' },
    { '@type': 'AdministrativeArea', name: 'Pas-de-Calais' },
    { '@type': 'AdministrativeArea', name: 'Aisne' },
    { '@type': 'AdministrativeArea', name: 'Somme' },
    { '@type': 'AdministrativeArea', name: 'Oise' },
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
  // La version statique (scripts/static-pages.js) y ajoute aussi l'adresse Google Maps
  // officielle renvoyée par l'API Google au moment du build.
  sameAs: [
    GOOGLE_PROFILE_URL,
    'https://www.mariages.net/organisation-mariage/leomentia-event--e412181',
    'https://www.instagram.com/leomentia.event/',
    'https://www.facebook.com/p/L%C3%A9omentia-Event-61583428934990/',
  ],
};

// Texte « À propos » : partagé par l'accueil, la page /a-propos et sa version
// statique (scripts/static-pages.js). « {formation} » = lien vers la formation.
export const ABOUT = {
  title: 'Une wedding planner à Valenciennes pour sécuriser chaque détail',
  paragraphs: [
    "Je suis Virginie, fondatrice de Léomentia Event, wedding planner à Valenciennes et dans toute la région Hauts-de-France. Ancienne opticienne, j'ai gardé la rigueur et la précision de mon ancien métier pour les mettre au service de votre mariage.",
    "Entre 2019 et 2021, j'ai accompagné une Wedding Planner & Designer sur de nombreux mariages. Cette expérience m'a appris à anticiper les imprévus, coordonner les prestataires et orchestrer chaque détail avec précision.",
    "J'ai ensuite suivi pendant 8 mois Next Step, le programme d'accompagnement de Manon, ancienne wedding planner et fondatrice {formation}. Cette formation m'a permis de structurer mon entreprise, ma méthode de travail et le suivi de chaque couple, pour vous offrir un accompagnement clair, rigoureux et pleinement professionnel.",
    'Mon rôle est simple : structurer votre projet, sécuriser votre organisation et transformer votre vision en une expérience inoubliable.',
  ],
  formation: { label: '« Les Inséparables »', href: 'https://www.instagram.com/les_inseparables_businesscoach/' },
  signature: 'Ici, le "presque" n\'existe pas.',
  values: [
    { title: 'Fiabilité', description: 'Ce qui est prévu est fait, dans les temps et avec soin.' },
    { title: 'Écoute', description: 'Je prends le temps de comprendre votre vision pour créer un mariage qui vous ressemble.' },
    { title: 'Dévouement', description: "Je coordonne l'invisible et sublime le visible pour créer une expérience mémorable." },
  ],
};

export const personJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  '@id': PERSON_ID,
  name: 'Virginie Bocquelet',
  jobTitle: 'Wedding planner & designer',
  description:
    "Fondatrice de Léomentia Event, wedding planner à Valenciennes. Ancienne opticienne, elle a accompagné une wedding planner & designer de 2019 à 2021, puis suivi le programme Next Step (Les Inséparables).",
  knowsAbout: ['Organisation de mariage', 'Coordination jour J', 'Scénographie de mariage', 'Décoration de mariage'],
  worksFor: { '@id': BUSINESS_ID },
  url: `${SITE}/a-propos`,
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

export const aboutPageJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'AboutPage',
  url: `${SITE}/a-propos`,
  name: 'À propos de Virginie — Léomentia Event',
  inLanguage: 'fr-FR',
  mainEntity: { '@id': PERSON_ID },
  about: { '@id': BUSINESS_ID },
};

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
  {
    name: "Organisation d'événements privés",
    serviceType: "Organisation d'événements privés",
    description:
      "Anniversaires, baptêmes, baby showers, départs en retraite, fiançailles… : organisation et décoration de vos événements privés, avec la même méthode que pour un mariage. Sur devis.",
  },
];

// Encart discret « événements privés » (page Services) — le mariage reste l'activité principale.
export const PRIVATE_EVENTS = {
  title: 'Et pour vos autres moments de\u00a0vie\u00a0?',
  text: "Le mariage reste mon cœur de métier, mais j'organise aussi vos événements privés, avec la même méthode et le même soin du détail.",
  kinds: ['Anniversaires', 'Baptêmes', 'Baby showers', 'Départs en retraite', 'Fiançailles', 'Fêtes de famille'],
};

export const servicesJsonLd = SERVICES.map((s) => ({
  '@context': 'https://schema.org',
  '@type': 'Service',
  name: s.name,
  serviceType: s.serviceType || 'Organisation de mariage',
  description: s.description,
  provider: { '@id': BUSINESS_ID },
  areaServed: 'Hauts-de-France',
  offers: s.price
    ? { '@type': 'Offer', priceCurrency: 'EUR', price: s.price, description: `À partir de ${Number(s.price).toLocaleString('fr-FR')} €` }
    : { '@type': 'Offer', priceCurrency: 'EUR', description: 'Sur devis personnalisé' },
}));

export const PAYMENT_SCHEDULE = '30 % à la signature, 30 % à mi-parcours et le solde 7 jours avant le jour J.';
