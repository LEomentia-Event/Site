import { useEffect, useState } from 'react';
import axios from 'axios';
import { Plus, X, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

// Une photo "en situation" avec des points chauds cliquables reliés aux prestations.
// Les coordonnées sont en % (x depuis la gauche, y depuis le haut) — faciles à ajuster.
const DEFAULT_IMAGE = '/images/showcase.webp';

const DEFAULT_HOTSPOTS = [
  { key: 'lieu', x: 52, y: 22, title: 'Recherche & négociation du lieu', desc: 'Un écrin de caractère qui vous ressemble.', link: '/blog/mariage-sur-mesure-lieu-scenographie' },
  { key: 'floral', x: 30, y: 72, title: 'Scénographie florale sur-mesure', desc: 'Pampa, roses poudrées et compositions signature.' },
  { key: 'table', x: 50, y: 55, title: 'Art de la table & décoration', desc: 'Vaisselle, bougies et détails raffinés.' },
  { key: 'coordination', x: 78, y: 48, title: 'Coordination des prestataires', desc: 'Le jour J orchestré, sans le moindre stress.' },
];

const HotspotContent = ({ h, testId }) => (
  <>
    <p className="font-cormorant text-lg text-coffee leading-snug pr-6">{h.title}</p>
    <p className="font-poppins text-sm text-coffee/70 mt-1">{h.desc}</p>
    {h.link && (
      <Link
        to={h.link}
        data-testid={testId}
        className="inline-flex items-center mt-3 font-poppins text-sm text-gold hover:text-gold-dark transition-colors"
      >
        Lire l'article
        <ArrowRight className="w-4 h-4 ml-1" strokeWidth={1.5} />
      </Link>
    )}
  </>
);

const InteractiveShowcase = ({
  image = DEFAULT_IMAGE,
  hotspots = DEFAULT_HOTSPOTS,
  eyebrow = 'Exploration',
  title = 'Cliquez pour révéler mon savoir-faire',
  subtitle = "Chaque détail de cette réalisation cache une prestation. Touchez les points pour la découvrir là où elle prend vie.",
}) => {
  const [active, setActive] = useState(null);
  const [links, setLinks] = useState({});
  const withLink = (spot) => ({ ...spot, link: links[spot.key] || spot.link });

  useEffect(() => {
    axios.get(`${process.env.REACT_APP_BACKEND_URL}/api/blog-showcase`).then((r) => setLinks(r.data || {})).catch(() => {});
  }, []);

  return (
    <section
      data-testid="interactive-showcase"
      className="py-16 lg:py-24 bg-coffee grain"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <span className="font-poppins text-peach text-sm uppercase tracking-[0.2em] mb-4 block">
            {eyebrow}
          </span>
          <h2 className="font-cormorant text-3xl sm:text-4xl lg:text-5xl text-cream mb-4">
            {title}
          </h2>
          <p className="font-poppins text-cream/70 max-w-2xl mx-auto">{subtitle}</p>
        </div>

        <div className="relative rounded-2xl overflow-hidden shadow-2xl">
          <img
            src={image}
            alt="Réalisation Léomentia Event"
            width="2000"
            height="1334"
            loading="lazy"
            className="w-full h-auto object-cover select-none"
          />
          <div className="absolute inset-0 bg-coffee/10" />

          {hotspots.map((spot, i) => {
            const h = withLink(spot);
            const isOpen = active === i;
            const openLeft = h.x > 60; // ouvre la carte vers la gauche si proche du bord droit
            return (
              <div
                key={i}
                className="absolute"
                style={{ left: `${h.x}%`, top: `${h.y}%`, transform: 'translate(-50%, -50%)' }}
              >
                <button
                  type="button"
                  data-testid={`hotspot-${i}`}
                  aria-label={h.title}
                  onClick={() => setActive(isOpen ? null : i)}
                  className={`relative flex items-center justify-center w-9 h-9 rounded-full transition-all duration-300 ${
                    isOpen ? 'bg-gold scale-110' : 'bg-white/90 hover:bg-white'
                  }`}
                >
                  {!isOpen && (
                    <span className="absolute inset-0 rounded-full bg-white/70 animate-ping" />
                  )}
                  {isOpen ? (
                    <X className="w-4 h-4 text-white relative z-10" strokeWidth={2} />
                  ) : (
                    <Plus className="w-4 h-4 text-coffee relative z-10" strokeWidth={2} />
                  )}
                </button>

                {isOpen && (
                  <div
                    data-testid={`hotspot-card-${i}`}
                    className={`hidden sm:block absolute z-20 w-60 bg-cream rounded-lg shadow-xl p-4 top-1/2 -translate-y-1/2 ${
                      openLeft ? 'right-12' : 'left-12'
                    }`}
                  >
                    <HotspotContent h={h} testId={`hotspot-link-${i}`} />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Mobile : la carte s'affiche sous l'image, sinon elle est rognée par le cadre. */}
        {active !== null && (
          <div data-testid="hotspot-card-mobile" className="sm:hidden relative mt-4 bg-cream rounded-lg shadow-xl p-4">
            <button
              type="button"
              aria-label="Fermer"
              data-testid="hotspot-card-mobile-close"
              onClick={() => setActive(null)}
              className="absolute top-3 right-3 text-coffee/50 hover:text-coffee"
            >
              <X className="w-4 h-4" strokeWidth={2} />
            </button>
            <HotspotContent h={withLink(hotspots[active])} testId={`hotspot-link-mobile-${active}`} />
          </div>
        )}
      </div>
    </section>
  );
};

export default InteractiveShowcase;
