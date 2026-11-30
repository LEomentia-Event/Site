import { AboutStory, AboutValues } from '@/components/AboutStory';
import FormulasCarousel from '@/components/FormulasCarousel';
import GuideOffer from '@/components/GuideOffer';
import ContactCta from '@/components/ContactCta';
import { Seo } from '@/components/Seo';
import { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Calendar,
  Users,
  Clock,
  Heart,
  CheckCircle,
  ArrowRight,
  Shield,
  Headphones,
  Sparkles,
  HandHeart,
} from 'lucide-react';
import GoogleReviews from '@/components/GoogleReviews';
import HomeFaq, { homeFaqJsonLd } from '@/components/HomeFaq';
import { businessJsonLd, personJsonLd, websiteJsonLd } from '@/lib/schema';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Formules affichées en carrousel sur mobile (version courte de la page Services).
const HOME_FORMULAS = [
  {
    id: 'complete',
    title: 'Organisation complète',
    tag: 'La tranquillité absolue',
    description: 'Je gère tout, de la première idée jusqu\u2019au jour J.',
    price: 'Sur devis',
    features: [
      'Recherche et sélection des prestataires',
      'Gestion du budget',
      'Rétroplanning complet',
      'Conception de la décoration',
      'Installation et coordination du jour J',
    ],
    popular: true,
  },
  {
    id: 'partial',
    title: 'Organisation partielle & scénographie',
    tag: 'Sur mesure',
    description: 'Vous avez commencé ; je vous accompagne pour finaliser et sublimer.',
    price: 'Sur devis',
    features: ['Audit de votre organisation', 'Création de la scénographie', 'Coordination des prestataires', 'Suivi personnalisé'],
  },
  {
    id: 'coordination',
    title: 'Coordination jour J',
    tag: 'Le jour parfait',
    description: 'Je prends les rênes quelques mois avant pour sécuriser chaque détail.',
    priceLabel: 'À partir de',
    price: '1\u00a0200\u00a0€',
    features: ['Prise en main idéalement 6 mois avant', 'Coordination des prestataires', 'Gestion du timing jour J', 'Vous profitez pleinement'],
  },
  {
    id: 'custom',
    title: 'Accompagnement sur mesure',
    tag: 'À la carte',
    description: 'Des prestations selon vos besoins spécifiques.',
    price: 'Sur devis',
    features: ['Coaching organisation', 'Création de papeterie', 'Scénographie et décoration', 'Conseil stratégique'],
  },
];

const HomePage = () => {
  const [videoReady, setVideoReady] = useState(false);
  const videoRef = useRef(null);
  const HERO_VIDEO_ID = '1AbLHKcd79Fmez_dbjb_oziIUmO09-ac0';
  const HERO_POSTER = '/images/hero-poster.webp';

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    v.defaultMuted = true;
    const tryPlay = () => {
      const p = v.play();
      if (p && p.catch) p.catch(() => {});
    };
    tryPlay();
    v.addEventListener('canplay', tryPlay, { once: true });
    return () => v.removeEventListener('canplay', tryPlay);
  }, []);

  return (
    <div data-testid="home-page" className="overflow-hidden">
      <Seo
        title="Wedding Planner Valenciennes | Léomentia Event"
        description="Wedding planner à Valenciennes et en Hauts-de-France : organisation complète, partielle ou coordination jour J. Réservez votre appel découverte gratuit."
        path="/"
        jsonLd={[businessJsonLd, personJsonLd, websiteJsonLd, homeFaqJsonLd]}
      />
      {/* Hero Section */}
      <section
        data-testid="hero-section"
        className="on-dark relative min-h-screen flex items-center justify-center grain"
      >
        <div className="absolute inset-0 overflow-hidden">
          <img
            src={HERO_POSTER}
            alt="Mariage élégant organisé par une wedding planner à Valenciennes"
            fetchPriority="high"
            width="1080"
            height="1920"
            className="absolute inset-0 w-full h-full object-cover object-[center_35%]"
          />
          <video
            ref={videoRef}
            data-testid="hero-video"
            className={`absolute inset-0 w-full h-full object-cover object-[center_35%] transition-opacity duration-1000 ${
              videoReady ? 'opacity-100' : 'opacity-0'
            }`}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            poster={HERO_POSTER}
            onLoadedData={() => setVideoReady(true)}
            onCanPlay={() => setVideoReady(true)}
            src={`${API}/drive/stream/${HERO_VIDEO_ID}`}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-coffee/60 via-coffee/40 to-coffee/70"></div>
        </div>

        <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center py-32">
          <h1 className="font-cormorant font-light text-4xl sm:text-5xl lg:text-6xl text-white leading-[1.1] mb-8 opacity-0 animate-fade-in-up animate-delay-200">
            <span className="block font-poppins font-normal not-italic text-peach text-xs sm:text-sm uppercase tracking-[0.4em] leading-normal mb-8">Wedding Planner & Designer à Valenciennes</span>
            Mariés pressés, stressés : ici le « presque » n’existe pas,{' '}
            <span className="italic text-peach">vivez léger !</span>
          </h1>
          <p className="font-poppins text-lg sm:text-xl text-white/90 max-w-2xl mx-auto mb-12 leading-relaxed opacity-0 animate-fade-in-up animate-delay-300">
            Je suis Virginie, wedding planner & designer à Valenciennes.
            J'accompagne les futurs mariés des Hauts-de-France qui veulent se
            libérer de la charge mentale et vivre un mariage fluide, élégant et
            parfaitement orchestré.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 opacity-0 animate-fade-in-up animate-delay-400">
            <Link to="/services">
              <Button
                data-testid="cta-services"
                className="bg-peach hover:bg-peach-light text-coffee font-poppins text-sm uppercase tracking-wider px-8 py-6 btn-shine"
              >
                Découvrir mes services
              </Button>
            </Link>
            <a
              href="https://calendly.com/virginie-bocquelet-pro/rdv-avec-virginie-de-leomentia"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button
                data-testid="cta-calendly-hero"
                variant="outline"
                className="border-white text-white hover:bg-white/10 font-poppins text-sm uppercase tracking-wider px-8 py-6"
              >
                Réserver un appel découverte
              </Button>
            </a>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce">
          <div className="w-6 h-10 border-2 border-white/50 rounded-full flex justify-center pt-2">
            <div className="w-1.5 h-3 bg-white/50 rounded-full"></div>
          </div>
        </div>
      </section>

      {/* Problems Section */}
      <section data-testid="problems-section" className="py-24 lg:py-32 bg-cream">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="font-cormorant text-3xl sm:text-4xl lg:text-5xl text-coffee mb-4">
              Votre mariage dans les Hauts-de-France,
              <br />
              sans la charge mentale
            </h2>
            <div className="section-divider mt-6"></div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Clock,
                text: "Vous manquez de temps pour gérer tous les prestataires",
              },
              {
                icon: Sparkles,
                text: "Vous avez trop d'idées et ne savez pas par où commencer",
              },
              {
                icon: Users,
                text: "La gestion du budget devient stressante",
              },
              {
                icon: Calendar,
                text: "Vous avez peur que le jour J devienne une course logistique",
              },
              {
                icon: HandHeart,
                text: "Vous voulez que vos témoins et votre famille profitent de la fête, au lieu de gérer le jour J",
              },
              {
                icon: Heart,
                text: "Vous voulez profiter de votre mariage, pas l'organiser",
              },
            ].map((item, index) => (
              <Card
                key={index}
                className="bg-white border-coffee/10 hover:border-gold/30 transition-all duration-300 group"
              >
                <CardContent className="p-6 flex items-start space-x-4">
                  <div className="w-10 h-10 rounded-full bg-gold/10 flex items-center justify-center flex-shrink-0 group-hover:bg-gold/20 transition-colors">
                    <item.icon
                      className="w-5 h-5 text-gold"
                      strokeWidth={1.5}
                    />
                  </div>
                  <p className="font-poppins text-coffee/80 leading-relaxed">
                    {item.text}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <p className="text-center font-poppins text-xl text-gold mt-12">
            C'est exactement pour cela que j'existe.
          </p>
        </div>
      </section>

      {/* About Section (contenu partagé avec la page /a-propos) */}
      <AboutStory showMoreLink />

      {/* Values Section */}
      <AboutValues />

      {/* Services Section */}
      <section
        data-testid="services-section"
        className="py-24 lg:py-32 bg-cream overflow-hidden"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-4 block">
              Services
            </span>
            <h2 className="font-cormorant text-3xl sm:text-4xl lg:text-5xl text-coffee mb-4">
              Mes accompagnements : organisation, design et coordination jour J
            </h2>
            <div className="section-divider mt-6"></div>
            <p data-testid="services-price-mention-home" className="font-poppins text-gold text-lg tracking-wide mt-6">
              À partir de 1 200€
            </p>
          </div>

          {/* Mobile : formules en cartes à faire glisser */}
          <FormulasCarousel items={HOME_FORMULAS} className="md:hidden" testId="home-formulas-carousel" />

          <div className="hidden md:grid grid-cols-1 md:grid-cols-2 gap-8">
            {[
              {
                title: 'Organisation complète de mariage',
                alt: 'Organisation complète de mariage dans les Hauts-de-France',
                description:
                  'Pour les couples qui souhaitent une tranquillité totale.',
                features: [
                  'Recherche et sélection des prestataires',
                  'Gestion du budget',
                  'Rétroplanning complet',
                  'Conception de la décoration',
                  'Installation et coordination du jour J',
                ],
                image:
                  '/images/organisation-mariage-hauts-de-france.webp',
              },
              {
                title: 'Organisation partielle & scénographie',
                alt: 'Scénographie et design de mariage',
                description:
                  "Idéal si vous avez déjà commencé l'organisation mais souhaitez un accompagnement professionnel pour finaliser.",
                features: [
                  'Audit de votre organisation',
                  'Création de la scénographie',
                  'Coordination des prestataires',
                  'Suivi personnalisé',
                ],
                image:
                  '/images/service-partial.webp',
              },
              {
                title: 'Coordination jour J',
                alt: 'Coordination jour J de mariage',
                price: '1 200€',
                description:
                  'Je prends les rênes quelques mois avant pour sécuriser chaque détail.',
                features: [
                  'Prise en main idéalement 6 mois avant',
                  'Coordination des prestataires',
                  'Gestion du timing jour J',
                  'Vous profitez pleinement',
                ],
                image:
                  '/images/service-coordination.webp',
              },
              {
                title: 'Accompagnement sur mesure',
                alt: 'Accompagnement sur mesure pour votre mariage',
                price: 'Sur devis',
                description:
                  'Des prestations à la carte selon vos besoins spécifiques.',
                features: [
                  'Coaching organisation',
                  'Création de papeterie',
                  'Scénographie et décoration',
                  'Conseil stratégique',
                ],
                image:
                  '/images/service-custom.webp',
              },
            ].map((service, index) => (
              <Card
                key={index}
                className="service-card bg-white border-coffee/10 overflow-hidden group"
              >
                <div className="aspect-[4/3] overflow-hidden">
                  <img
                    src={service.image}
                    alt={service.alt}
                    width="1200"
                    height="900"
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <CardContent className="p-8">
                  <div className="mb-4">
                    <h3 className="font-cormorant text-2xl text-coffee">
                      {service.title}
                    </h3>
                  </div>
                  <p className="font-poppins text-coffee/70 mb-6">
                    {service.description}
                  </p>
                  <ul className="space-y-3">
                    {service.features.map((feature, idx) => (
                      <li
                        key={idx}
                        className="flex items-start font-poppins text-coffee/80"
                      >
                        <CheckCircle
                          className="w-5 h-5 text-gold mr-3 flex-shrink-0 mt-0.5"
                          strokeWidth={1.5}
                        />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="text-center mt-12">
            <Link to="/services">
              <Button
                data-testid="cta-all-services"
                variant="outline"
                className="border-coffee text-coffee hover:bg-coffee hover:text-white font-poppins text-sm uppercase tracking-wider px-8 py-3"
              >
                Voir tous les services
                <ArrowRight className="w-4 h-4 ml-2" strokeWidth={1.5} />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Process Section */}
      <section
        data-testid="process-section"
        className="py-24 lg:py-32 bg-white"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-4 block">
              Processus
            </span>
            <h2 className="font-cormorant text-3xl sm:text-4xl lg:text-5xl text-coffee mb-4">
              Comment se déroule l'organisation de votre mariage
            </h2>
            <div className="section-divider mt-6"></div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                step: '01',
                title: 'Appel découverte',
                description:
                  'Nous échangeons sur votre projet et vos besoins.',
              },
              {
                step: '02',
                title: 'Structuration',
                description: 'Budget, prestataires, rétroplanning.',
              },
              {
                step: '03',
                title: 'Préparation',
                description:
                  'Coordination et suivi de tous les prestataires.',
              },
              {
                step: '04',
                title: 'Jour J',
                description:
                  "Je gère toute l'organisation pour que vous profitiez pleinement.",
              },
            ].map((step, index) => (
              <div key={index} className="text-center relative">
                <div className="w-16 h-16 rounded-full bg-peach flex items-center justify-center mx-auto mb-6">
                  <span className="font-cormorant text-2xl text-coffee">
                    {step.step}
                  </span>
                </div>
                <h3 className="font-cormorant text-xl text-coffee mb-3">
                  {step.title}
                </h3>
                <p className="font-poppins text-coffee/70">{step.description}</p>
                {index < 3 && (
                  <div className="hidden lg:block absolute top-8 left-[60%] w-[80%] h-0.5 bg-gradient-to-r from-gold/50 to-transparent"></div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials Preview */}
      {(
        <section
          data-testid="testimonials-preview"
          className="pt-24 pb-16 lg:pt-32 lg:pb-24 bg-cream"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-4 block">
                Témoignages
              </span>
              <h2 className="font-cormorant text-3xl sm:text-4xl lg:text-5xl text-coffee mb-4">
                Témoignages de mariés
              </h2>
              <div className="section-divider mt-6"></div>
            </div>
          </div>

          <GoogleReviews />

          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center">
              <Link to="/temoignages">
                <Button
                  data-testid="cta-all-testimonials"
                  variant="outline"
                  className="border-coffee text-coffee hover:bg-coffee hover:text-white font-poppins text-sm uppercase tracking-wider px-8 py-3"
                >
                  Voir tous les témoignages
                  <ArrowRight className="w-4 h-4 ml-2" strokeWidth={1.5} />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      )}

      <GuideOffer />

      <HomeFaq />

      {/* CTA Section */}
      <ContactCta
        testId="cta-contact-home"
        title="Et si on parlait de votre mariage à Valenciennes ?"
        text="Racontez-moi votre projet, ou réservez un appel découverte offert de 20 minutes, sans engagement, pour faire le point sur votre organisation."
      />
    </div>
  );
};

export default HomePage;
