import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { PRIVATE_EVENTS } from '@/lib/schema';

// Encart discret : autres événements (anniversaires, baptêmes…). Placé sur la
// page Services, après les formules mariage, pour ne pas brouiller le message principal.
export const PrivateEventsNote = () => (
  <section data-testid="private-events" className="py-12 lg:py-16 bg-white">
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-gold/25 bg-cream/50 px-6 py-8 sm:px-10 sm:py-10 text-center">
        <span className="inline-flex items-center gap-2 font-poppins text-gold text-xs uppercase tracking-[0.2em] mb-3">
          <Sparkles className="w-4 h-4" strokeWidth={1.5} />
          Événements privés
        </span>
        <h2 className="font-cormorant text-2xl sm:text-3xl text-coffee mb-3">{PRIVATE_EVENTS.title}</h2>
        <p className="font-poppins text-coffee/75 max-w-2xl mx-auto mb-6">{PRIVATE_EVENTS.text}</p>
        <ul className="flex flex-wrap justify-center gap-2 mb-6">
          {PRIVATE_EVENTS.kinds.map((k) => (
            <li key={k} className="rounded-full border border-coffee/15 bg-white px-4 py-1.5 font-poppins text-sm text-coffee/80">
              {k}
            </li>
          ))}
        </ul>
        <p className="font-poppins text-sm text-coffee/70">
          Sur devis ·{' '}
          <Link to="/contact" data-testid="private-events-contact" className="text-gold underline underline-offset-4 hover:text-gold-dark">
            Parlons de votre événement
          </Link>
        </p>
      </div>
    </div>
  </section>
);

export default PrivateEventsNote;
