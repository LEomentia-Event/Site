import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';

// Espace insécable avant ? ! : ; (typographie française, évite un « ? » seul).
const fr = (t) => String(t).replace(/(\d) (?=\D)/g, '$1\u00a0').replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

// Bloc d'appel à l'action de fin de page : un seul bouton « Me contacter » qui
// mène à la page Contact (formulaire + appel découverte de 20 min sur Calendly).
// Sur mobile, la barre fixe « Me contacter » joue déjà ce rôle : le bloc reste
// affiché (titre et texte), mais c'est surtout la version PC qui en a besoin.
export const ContactCta = ({
  title = 'Et si on parlait de votre mariage ?',
  text = 'Écrivez-moi ou réservez un appel découverte offert de 20 minutes, sans engagement.',
  testId = 'cta-contact',
  light = false,
}) => (
  <section
    data-testid={`${testId}-section`}
    className={`py-24 lg:py-32 relative overflow-hidden ${light ? 'bg-cream' : 'bg-coffee grain'}`}
  >
    <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
      <h2 className={`font-cormorant text-3xl sm:text-4xl lg:text-5xl mb-6 ${light ? 'text-coffee' : 'text-white'}`}>
        {fr(title)}
      </h2>
      <p className={`font-poppins text-lg max-w-2xl mx-auto mb-4 ${light ? 'text-coffee/70' : 'text-cream/80'}`}>
        {fr(text)}
      </p>
      <p className={`font-poppins text-sm mb-10 ${light ? 'text-coffee/60' : 'text-cream/60'}`}>
        Réponse sous 48 h (jours ouvrés) · Accompagnements à partir de 1&nbsp;200&nbsp;€
      </p>
      <Link to="/contact">
        <Button
          data-testid={testId}
          className={`font-poppins text-sm uppercase tracking-wider px-10 py-6 btn-shine ${
            light ? 'bg-gold hover:bg-gold-dark text-white' : 'bg-peach hover:bg-peach-light text-coffee'
          }`}
        >
          <Mail className="w-4 h-4 mr-2" strokeWidth={1.5} />
          Me contacter
        </Button>
      </Link>
    </div>
  </section>
);

export default ContactCta;
