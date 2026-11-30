import PrivateEventsNote from '@/components/PrivateEventsNote';
import FormulasCarousel from '@/components/FormulasCarousel';
import ContactCta from '@/components/ContactCta';
import { FaqList, homeFaqJsonLd } from '@/components/HomeFaq';
import { servicesJsonLd, PAYMENT_SCHEDULE } from '@/lib/schema';
import { Seo } from '@/components/Seo';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CheckCircle, ArrowRight, Star } from 'lucide-react';

const ServicesPage = () => {
  const services = [
    {
      id: 'complete',
      title: 'Organisation complète',
      subtitle: 'La tranquillité absolue',
      description:
        'Pour les couples qui souhaitent confier l\'intégralité de l\'organisation à une professionnelle. De la première idée jusqu\'au jour J, je gère tout.',
      features: [
        'Premier rendez-vous pour comprendre votre vision',
        'Recherche et sélection des prestataires',
        'Négociation des contrats',
        'Gestion complète du budget',
        'Création du rétroplanning détaillé',
        'Conception de la décoration et scénographie',
        'Suivi régulier et disponibilité illimitée',
        'Installation et coordination le jour J',
        'Présence des préparatifs jusqu\'au gâteau',
      ],
      image: '/images/organisation-mariage-hauts-de-france.webp',
      popular: true,
    },
    {
      id: 'partial',
      title: 'Organisation partielle & scénographie',
      subtitle: 'L\'accompagnement sur mesure',
      description:
        'J\'organise votre journée de mariage avec les prestataires que vous avez déjà sélectionnés, et je co-construis avec vous l\'intégralité de la décoration et de la scénographie.',
      features: [
        'Audit complet de votre organisation actuelle',
        'Conseils sur les prestataires restants',
        'Création de la scénographie complète',
        'Coordination avec vos prestataires',
        'Planning détaillé du jour J',
        'Suivi jusqu\'au mariage',
        'Coordination le jour J',
      ],
      image: '/images/service-partial.webp',
      popular: false,
    },
    {
      id: 'coordination',
      title: 'Coordination jour J',
      price: '1 200€',
      subtitle: 'Le jour parfait',
      description:
        'Je prends les rênes quelques mois avant le mariage pour sécuriser chaque détail et coordonner tous les prestataires. Vous profitez pleinement de votre journée.',
      features: [
        'Prise en main idéalement 6 mois avant le mariage',
        'Rencontre avec tous vos prestataires',
        'Création du planning minute par minute',
        'Répétition générale si souhaitée',
        'Coordination complète le jour J',
        'Point de contact unique pour les prestataires',
        'Gestion des imprévus',
      ],
      image: '/images/service-coordination.webp',
      popular: false,
    },
    {
      id: 'custom',
      title: 'Accompagnement sur mesure',
      price: 'Sur devis',
      subtitle: 'Vos besoins, votre budget',
      description:
        'Des prestations à la carte selon vos besoins spécifiques. Parce que chaque projet est unique.',
      features: [
        'Coaching organisation',
        'Création de papeterie',
        'Scénographie et décoration',
        'Conseil stratégique',
        'Désinstallation décoration',
        'Accompagnement prestataires',
      ],
      image: '/images/service-custom.webp',
      popular: false,
    },
  ];

  // Version mobile : cartes à faire défiler (voir FormulasCarousel).
  const formulas = services.map((s) => {
    const devis = !s.price || s.price === 'Sur devis';
    return {
      id: s.id,
      title: s.title,
      tag: s.subtitle,
      description: s.description,
      priceLabel: devis ? null : 'À partir de',
      price: devis ? 'Sur devis' : s.price.replace(/\s*€$/, '\u00a0€'),
      features: s.features,
      popular: s.popular,
    };
  });

  const options = [
    {
      title: 'Désinstallation décoration',
      price: '300€',
      description: 'Je gère le démontage et la récupération de toute la décoration après votre mariage.',
    },
    {
      title: 'Papeterie sur mesure',
      price: 'Sur devis',
      description: 'Faire-part, menus, marque-places... Une papeterie cohérente avec votre thème.',
    },
    {
      title: 'Scénographie clé en main',
      price: 'Sur devis',
      description: 'Conception complète de l\'univers visuel de votre mariage.',
    },
  ];

  return (
    <div data-testid="services-page" className="pt-20">
      <Seo
        title="Services & Formules — Léomentia Event | Wedding Planner"
        description="Organisation complète, organisation partielle & scénographie, coordination jour J et accompagnement sur mesure dans les Hauts-de-France. Accompagnements à partir de 1 200 € (coordination jour J)."
        path="/services"
        jsonLd={[...servicesJsonLd, homeFaqJsonLd]}
      />
      {/* Hero */}
      <section className="pt-10 pb-8 sm:py-24 lg:py-32 bg-cream">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-4 block">
            Services
          </span>
          <h1 className="font-cormorant text-4xl sm:text-5xl lg:text-6xl text-coffee mb-6">
            Mes accompagnements
          </h1>
          <p className="font-poppins text-lg text-coffee/70 max-w-2xl mx-auto">
            Des formules pensées pour s'adapter à chaque projet, chaque budget,
            chaque histoire. Trouvez celle qui vous correspond.
          </p>
          <p data-testid="services-price-mention" className="font-poppins text-gold text-lg tracking-wide mt-6 sm:mt-8">
            À partir de 1&nbsp;200&nbsp;€ (coordination jour&nbsp;J)
          </p>
          <Link to="/blog/cout-wedding-planner" data-testid="services-pricing-article-link" className="inline-block mt-3 font-poppins text-sm text-coffee/70 underline decoration-gold/40 underline-offset-4 hover:text-gold transition-colors">
            Comprendre les tarifs d'un wedding planner
          </Link>
        </div>
      </section>

      {/* Services */}
      <section className="py-12 lg:py-24 bg-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Mobile : formules en cartes à faire glisser */}
          <FormulasCarousel items={formulas} className="lg:hidden" testId="services-carousel" />

          {/* PC : présentation détaillée avec photos */}
          <div className="hidden lg:block space-y-24">
            {services.map((service, index) => (
              <div
                key={service.id}
                data-testid={`service-${service.id}`}
                className={`grid grid-cols-1 lg:grid-cols-2 gap-12 items-center ${
                  index % 2 === 1 ? 'lg:flex-row-reverse' : ''
                }`}
              >
                <div className={index % 2 === 1 ? 'lg:order-2' : ''}>
                  <div className="relative aspect-[4/3] rounded-lg overflow-hidden img-zoom">
                    <img
                      src={service.image}
                      alt={service.title}
                      width="1200"
                      height="900"
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    {service.popular && (
                      <div className="absolute top-4 right-4 bg-gold text-white px-4 py-1 rounded-full font-poppins text-sm flex items-center">
                        <Star className="w-4 h-4 mr-1 fill-white" strokeWidth={1.5} />
                        Populaire
                      </div>
                    )}
                  </div>
                </div>

                <div className={index % 2 === 1 ? 'lg:order-1' : ''}>
                  <span className="font-poppins text-gold text-sm uppercase tracking-wide">
                    {service.subtitle}
                  </span>
                  <div className="mt-2 mb-4">
                    <h2 className="font-cormorant text-3xl lg:text-4xl text-coffee">
                      {service.title}
                    </h2>
                  </div>
                  <p className="font-poppins text-coffee/70 mb-8 leading-relaxed">
                    {service.description}
                  </p>

                  <ul className="space-y-3 mb-8">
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

                  <a
                    href="https://calendly.com/virginie-bocquelet-pro/rdv-avec-virginie-de-leomentia"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button
                      data-testid={`cta-service-${service.id}`}
                      className="bg-gold hover:bg-gold-dark text-white font-poppins text-sm uppercase tracking-wider px-8 py-3"
                    >
                      Réserver un appel
                      <ArrowRight className="w-4 h-4 ml-2" strokeWidth={1.5} />
                    </Button>
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Options */}
      <section className="py-16 lg:py-24 bg-cream">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-4 block">
              Options
            </span>
            <h2 className="font-cormorant text-3xl sm:text-4xl text-coffee mb-4">
              Prestations complémentaires
            </h2>
            <div className="section-divider mt-6"></div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {options.map((option, index) => (
              <Card
                key={index}
                className="bg-white border-coffee/10 hover:border-gold/30 transition-all duration-300"
              >
                <CardContent className="p-8 text-center">
                  <h3 className="font-cormorant text-xl text-coffee mb-2">
                    {option.title}
                  </h3>
                  <p className="font-poppins text-coffee/70">{option.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Événements privés : encart discret */}
      <PrivateEventsNote />

      {/* Paiement + FAQ */}
      <section data-testid="services-faq-section" className="py-16 lg:py-24 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div data-testid="payment-schedule" className="rounded-lg border border-coffee/10 bg-cream/60 p-8 mb-16">
            <h2 className="font-cormorant text-3xl text-coffee mb-3">Échéances de paiement</h2>
            <p className="font-poppins text-coffee/75 leading-relaxed">
              Pour toutes les formules, le règlement se fait en trois fois : {PAYMENT_SCHEDULE}
            </p>
          </div>
          <h2 className="font-cormorant text-3xl sm:text-4xl text-coffee text-center mb-10">
            Questions fréquentes
          </h2>
          <FaqList testId="services-faq" />

          <div data-testid="services-guides" className="mt-14 rounded-lg border border-coffee/10 p-8">
            <h2 className="font-cormorant text-2xl sm:text-3xl text-coffee mb-4">Pour vous aider à choisir</h2>
            <ul className="space-y-3 font-poppins text-coffee/80">
              <li>
                <Link to="/blog/cout-wedding-planner" className="underline decoration-gold/40 underline-offset-4 hover:text-gold">
                  Combien coûte un wedding planner ? Tarifs et formules comparés
                </Link>
              </li>
              <li>
                <Link to="/blog/coordination-jour-j-proche-ou-professionnelle" className="underline decoration-gold/40 underline-offset-4 hover:text-gold">
                  Coordination du jour J : un proche ou une professionnelle ?
                </Link>
              </li>
              <li>
                <Link to="/blog/fiancailles-par-ou-commencer-mariage" className="underline decoration-gold/40 underline-offset-4 hover:text-gold">
                  Fiancés : par où commencer l&apos;organisation de votre mariage ?
                </Link>
              </li>
              <li>
                <Link to="/retroplanning-mariage" className="underline decoration-gold/40 underline-offset-4 hover:text-gold">
                  Le rétroplanning de mariage offert (PDF)
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* CTA */}
      <ContactCta
        testId="cta-contact-services"
        title="Vous ne savez pas quelle formule choisir ?"
        text="Pas de panique ! Écrivez-moi ou réservez un appel découverte offert de 20 minutes : je vous conseillerai la formule la plus adaptée à votre projet."
      />
    </div>
  );
};

export default ServicesPage;
