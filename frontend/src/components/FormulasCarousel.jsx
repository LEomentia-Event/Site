import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, Star } from 'lucide-react';

const MAX_FEATURES = 5;

// Formules présentées en cartes qui défilent au doigt (mobile) : la carte
// suivante dépasse pour inviter à faire glisser, la formule « populaire » est
// mise en avant en foncé, et des points indiquent la position.
export const FormulasCarousel = ({ items, className = '', testId = 'formulas-carousel' }) => {
  const trackRef = useRef(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState({});

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    const onScroll = () => {
      const cards = [...track.children];
      const center = track.scrollLeft + track.clientWidth / 2;
      let best = 0;
      let bestDist = Infinity;
      cards.forEach((c, i) => {
        const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - center);
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });
      setActive(best);
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => track.removeEventListener('scroll', onScroll);
  }, []);

  const goTo = (i) => {
    const track = trackRef.current;
    const card = track?.children[i];
    if (card) track.scrollTo({ left: card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2, behavior: 'smooth' });
  };

  return (
    <div data-testid={testId} className={className}>
      <div
        ref={trackRef}
        className="no-scrollbar flex gap-4 overflow-x-auto snap-x snap-mandatory px-4 pt-4 pb-6 -mx-4"
        style={{ scrollPaddingLeft: '1rem', scrollPaddingRight: '1rem' }}
      >
        {items.map((f) => {
          const dark = f.popular;
          const extra = f.features.length - MAX_FEATURES;
          const shown = open[f.id] || extra <= 0 ? f.features : f.features.slice(0, MAX_FEATURES);
          return (
            <article
              key={f.id}
              data-testid={`formula-card-${f.id}`}
              className={`relative snap-center shrink-0 w-[84%] max-w-sm flex flex-col rounded-2xl p-6 border shadow-lg ${
                dark ? 'bg-coffee border-coffee text-cream' : 'bg-white border-coffee/10 text-coffee'
              }`}
            >
              {f.popular && (
                <span className="absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full bg-peach text-coffee px-3 py-1 font-poppins text-xs font-medium">
                  <Star className="w-3 h-3 fill-coffee" strokeWidth={1.5} />
                  Populaire
                </span>
              )}

              <div className="flex items-start justify-between gap-3 pb-4 border-b border-current/10" style={{ borderColor: dark ? 'rgba(238,234,234,0.15)' : 'rgba(61,33,26,0.1)' }}>
                <h3 className={`font-cormorant text-2xl leading-tight ${dark ? 'text-white' : 'text-coffee'}`}>{f.title}</h3>
                {f.tag && (
                  <span
                    className={`shrink-0 rounded-full px-3 py-1 font-poppins text-[11px] leading-tight text-center max-w-[45%] ${
                      dark ? 'bg-white/10 text-cream' : 'bg-cream text-coffee/80'
                    }`}
                  >
                    {f.tag}
                  </span>
                )}
              </div>

              <p className={`font-poppins text-sm mt-4 ${dark ? 'text-cream/80' : 'text-coffee/70'}`}>{f.description}</p>

              <div className={`rounded-xl px-4 py-4 mt-5 ${dark ? 'bg-white/5' : 'bg-cream/70'}`}>
                {f.priceLabel && (
                  <span className={`block font-poppins text-xs uppercase tracking-wider ${dark ? 'text-peach' : 'text-gold'}`}>
                    {f.priceLabel}
                  </span>
                )}
                <span className={`font-cormorant text-4xl ${dark ? 'text-white' : 'text-coffee'}`}>{f.price}</span>
              </div>

              <ul className={`space-y-2.5 mt-5 ${extra > 0 ? 'mb-3' : 'mb-6'}`}>
                {shown.map((feat) => (
                  <li key={feat} className={`flex items-start font-poppins text-sm ${dark ? 'text-cream/90' : 'text-coffee/80'}`}>
                    <span className={`mr-2.5 mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${dark ? 'bg-peach text-coffee' : 'bg-gold text-white'}`}>
                      <Check className="w-3 h-3" strokeWidth={2.5} />
                    </span>
                    {feat}
                  </li>
                ))}
              </ul>
              {extra > 0 && (
                <button
                  type="button"
                  onClick={() => setOpen((o) => ({ ...o, [f.id]: !o[f.id] }))}
                  aria-expanded={!!open[f.id]}
                  className={`mb-6 self-start inline-flex items-center gap-1 font-poppins text-sm underline underline-offset-4 ${dark ? 'text-peach' : 'text-gold'}`}
                >
                  {open[f.id] ? 'Voir moins' : `Voir les ${extra} autres inclusions`}
                  <ChevronDown className={`w-4 h-4 transition-transform ${open[f.id] ? 'rotate-180' : ''}`} strokeWidth={1.5} />
                </button>
              )}

              <Link
                to="/contact#rendez-vous"
                data-testid={`formula-cta-${f.id}`}
                className={`mt-auto block text-center rounded-full py-3 font-poppins text-sm uppercase tracking-wider transition-colors ${
                  dark ? 'bg-peach text-coffee hover:bg-peach-light' : 'bg-coffee text-white hover:bg-coffee/90'
                }`}
              >
                Réserver un appel
              </Link>
            </article>
          );
        })}
      </div>

      <div className="flex justify-center gap-2" role="tablist" aria-label="Choisir une formule">
        {items.map((f, i) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-label={f.title}
            onClick={() => goTo(i)}
            className={`h-2 rounded-full transition-all ${i === active ? 'w-6 bg-coffee' : 'w-2 bg-coffee/20'}`}
          />
        ))}
      </div>
    </div>
  );
};

export default FormulasCarousel;
