import { Link } from 'react-router-dom';
import { ArrowRight, Shield, Headphones, Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ABOUT } from '@/lib/schema';

// Paragraphe avec le lien vers la formation à la place de « {formation} ».
const renderParagraph = (text) => {
  if (!text.includes('{formation}')) return text;
  const [before, after] = text.split('{formation}');
  return (
    <>
      {before}
      <a
        href={ABOUT.formation.href}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="about-training-link"
        className="text-gold underline decoration-gold/40 underline-offset-4 hover:decoration-gold transition-colors"
      >
        {ABOUT.formation.label}
      </a>
      {after}
    </>
  );
};

// Bloc « À propos » (photo + parcours de Virginie), utilisé sur l'accueil et sur /a-propos.
export const AboutStory = ({ headingLevel = 'h2', className = 'py-24 lg:py-32', showMoreLink = false }) => {
  const Heading = headingLevel;
  const [first, ...rest] = ABOUT.paragraphs;
  return (
    <section data-testid="about-section" className={`bg-white ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className={`grid grid-cols-1 lg:grid-cols-2 gap-16 ${headingLevel === 'h1' ? 'lg:items-start' : 'items-center'}`}>
          <div className="relative">
            <div className="aspect-[4/5] rounded-lg overflow-hidden img-zoom">
              <img
                src="/images/wedding-planner-valenciennes.webp"
                alt="Virginie, wedding planner et designer à Valenciennes"
                width="1200"
                height="1799"
                loading={headingLevel === 'h1' ? 'eager' : 'lazy'}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="absolute -bottom-6 -right-6 w-32 h-32 bg-gold/10 rounded-lg -z-10"></div>
            <div className="absolute -top-6 -left-6 w-24 h-24 border-2 border-gold/30 rounded-lg -z-10"></div>
          </div>

          <div>
            <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-4 block">À propos</span>
            <Heading className="font-cormorant text-3xl sm:text-4xl lg:text-5xl text-coffee mb-8">{ABOUT.title}</Heading>
            <div className="space-y-6 font-poppins text-coffee/80 leading-relaxed">
              <p>
                {/* « Virginie » en gras dans le premier paragraphe */}
                {first.split('Virginie')[0]}
                <strong className="text-coffee">Virginie</strong>
                {first.split('Virginie').slice(1).join('Virginie')}
              </p>
              {rest.map((p) => (
                <p key={p.slice(0, 24)} data-testid={p.includes('{formation}') ? 'about-training' : undefined}>
                  {renderParagraph(p)}
                </p>
              ))}
              <p className="text-gold italic">{ABOUT.signature}</p>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Link to="/contact">
                <Button
                  data-testid="cta-contact-about"
                  className="bg-gold hover:bg-gold-dark text-white font-poppins text-sm uppercase tracking-wider px-8 py-3"
                >
                  Me contacter
                  <ArrowRight className="w-4 h-4 ml-2" strokeWidth={1.5} />
                </Button>
              </Link>
              {showMoreLink && (
                <Link
                  to="/a-propos"
                  data-testid="about-more-link"
                  className="font-poppins text-sm text-coffee underline underline-offset-4 decoration-gold/50 hover:decoration-gold"
                >
                  En savoir plus sur mon parcours
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

const VALUE_ICONS = [Shield, Headphones, Heart];

// « Mes valeurs » : 3 cartes sur fond foncé.
export const AboutValues = () => (
  <section data-testid="values-section" className="py-24 lg:py-32 bg-coffee">
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-16">
        <span className="font-poppins text-peach text-sm uppercase tracking-[0.2em] mb-4 block">Mes valeurs</span>
        <h2 className="font-cormorant text-3xl sm:text-4xl lg:text-5xl text-white mb-4">Ce qui guide chaque projet</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {ABOUT.values.map((value, index) => {
          const Icon = VALUE_ICONS[index] || Heart;
          return (
            <div
              key={value.title}
              className="value-card bg-coffee-light/30 border border-peach/10 rounded-lg p-8 text-center hover:border-peach/30 transition-all duration-300"
            >
              <div className="w-16 h-16 rounded-full bg-peach/10 flex items-center justify-center mx-auto mb-6">
                <Icon className="w-8 h-8 text-peach" strokeWidth={1.5} />
              </div>
              <h3 className="font-cormorant text-2xl text-peach mb-4">{value.title}</h3>
              <p className="font-poppins text-cream/80">{value.description}</p>
            </div>
          );
        })}
      </div>
    </div>
  </section>
);

export default AboutStory;
