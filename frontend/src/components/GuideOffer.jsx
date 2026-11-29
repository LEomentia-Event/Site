import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import { CheckCircle, Download, Gift } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;
export const GUIDE_PDF = '/guides/retroplanning-mariage-leomentia-event.pdf';
const FIELD_CLASS = 'input-elegant border-coffee/20 focus:border-gold bg-white';

const POINTS = [
  'Ce qu’il faut réserver, et à quel moment',
  'Les prestataires qui partent le plus vite',
  'Une checklist à imprimer et à cocher au fil des mois',
];

// Encart « Rétroplanning de mariage offert » : le PDF contre le prénom et
// l'email. Le serveur envoie le guide, puis 3 emails de conseils sur 2 semaines.
export const GuideOffer = ({ id = 'retroplanning', className = 'bg-cream', headingLevel = 'h2' }) => {
  const { pathname } = useLocation();
  const [form, setForm] = useState({ first_name: '', email: '', website: '' });
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState('idle'); // idle | sending | done | error
  const Heading = headingLevel;

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!consent) return;
    setStatus('sending');
    try {
      await axios.post(`${API}/guide`, { ...form, consent: true, source_page: pathname });
      setStatus('done');
    } catch {
      setStatus('error');
    }
  };

  return (
    <section id={id} data-testid="guide-offer" className={`py-16 lg:py-24 scroll-mt-20 ${className}`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-5 gap-10 lg:gap-16 items-center">
        <div className="md:col-span-2 flex justify-center">
          <img
            src="/images/retroplanning-couverture.webp"
            alt="Couverture du rétroplanning de mariage Léomentia Event"
            width="640"
            height="900"
            loading="lazy"
            className="w-48 sm:w-60 lg:w-72 h-auto rounded-md shadow-2xl -rotate-2"
          />
        </div>

        <div className="md:col-span-3">
          <span className="inline-flex items-center gap-2 font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-4">
            <Gift className="w-4 h-4" strokeWidth={1.5} />
            Offert
          </span>
          <Heading className="font-cormorant text-3xl sm:text-4xl text-coffee mb-4">
            Votre rétroplanning de mariage
          </Heading>
          <p className="font-poppins text-coffee/75 mb-5">
            Toutes les étapes de votre organisation, de 2&nbsp;ans avant jusqu&apos;au jour&nbsp;J,
            réunies dans un PDF simple à suivre. Je vous l&apos;envoie par email.
          </p>
          <ul className="space-y-2 mb-8">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start font-poppins text-sm text-coffee/80">
                <CheckCircle className="w-4 h-4 text-gold mr-2 mt-0.5 flex-shrink-0" strokeWidth={1.5} />
                {p}
              </li>
            ))}
          </ul>

          {status === 'done' ? (
            <div data-testid="guide-offer-done" className="rounded-lg border border-gold/30 bg-white p-6">
              <p className="font-cormorant text-2xl text-coffee mb-2">C&apos;est envoyé&nbsp;!</p>
              <p className="font-poppins text-sm text-coffee/75 mb-5">
                Votre rétroplanning arrive dans votre boîte mail. S&apos;il n&apos;y est pas d&apos;ici quelques
                minutes, jetez un œil aux onglets Promotions ou Spam. Vous pouvez aussi le télécharger tout de suite&nbsp;:
              </p>
              <a href={GUIDE_PDF} target="_blank" rel="noopener noreferrer" data-testid="guide-offer-download">
                <Button className="bg-gold hover:bg-gold-dark text-white font-poppins text-sm uppercase tracking-wider px-6 py-3">
                  <Download className="w-4 h-4 mr-2" strokeWidth={1.5} />
                  Télécharger le PDF
                </Button>
              </a>
            </div>
          ) : (
            <form onSubmit={onSubmit} data-testid="guide-offer-form" className="space-y-4">
              {/* Champ piège pour les robots, invisible pour les visiteurs */}
              <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
                <label htmlFor={`${id}-website`}>Ne pas remplir</label>
                <input id={`${id}-website`} name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={onChange} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label htmlFor={`${id}-first-name`} className="font-poppins text-coffee text-sm">Prénom</Label>
                  <Input
                    id={`${id}-first-name`}
                    name="first_name"
                    autoComplete="given-name"
                    required
                    value={form.first_name}
                    onChange={onChange}
                    placeholder="Votre prénom"
                    className={FIELD_CLASS}
                    data-testid="guide-input-name"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`${id}-email`} className="font-poppins text-coffee text-sm">E-mail</Label>
                  <Input
                    id={`${id}-email`}
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={form.email}
                    onChange={onChange}
                    placeholder="votre@email.com"
                    className={FIELD_CLASS}
                    data-testid="guide-input-email"
                  />
                </div>
              </div>
              <label className="flex items-start gap-3 font-poppins text-xs sm:text-sm text-coffee/70 leading-relaxed cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-1 h-4 w-4 flex-shrink-0 accent-gold cursor-pointer"
                  data-testid="guide-consent"
                />
                <span>
                  J&apos;accepte de recevoir le rétroplanning et 3 emails de conseils sur 2 semaines.
                  Désinscription en un clic.{' '}
                  <Link to="/politique-de-confidentialite" className="text-gold underline hover:text-gold-dark">
                    En savoir plus
                  </Link>
                </span>
              </label>
              <Button
                type="submit"
                disabled={!consent || status === 'sending'}
                data-testid="guide-submit"
                className="bg-gold hover:bg-gold-dark text-white font-poppins text-sm uppercase tracking-wider px-8 py-3 w-full sm:w-auto disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Gift className="w-4 h-4 mr-2" strokeWidth={1.5} />
                {status === 'sending' ? 'Envoi en cours…' : 'Recevoir mon rétroplanning'}
              </Button>
              {status === 'error' && (
                <p role="alert" className="font-poppins text-sm text-red-700">
                  Une erreur est survenue. Réessayez dans un instant, ou écrivez-moi à contact@leomentia-event.fr.
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </section>
  );
};

export default GuideOffer;
