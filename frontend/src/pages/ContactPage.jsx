import { Seo } from '@/components/Seo';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Phone, Mail, MapPin, Clock, Send, CheckCircle, Star, CalendarHeart, Euro } from 'lucide-react';
import { toast } from 'sonner';
import axios from 'axios';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

const EMPTY_FORM = { name: '', email: '', phone: '', wedding_date: '', source: '', message: '', website: '' };
const DATE_UNKNOWN = 'Pas encore fixée';
const SOURCES = [
  'Recherche Google',
  'Instagram',
  'Facebook',
  'Bouche-à-oreille',
  'Un prestataire ou un lieu de réception',
  'Un salon du mariage',
  'Autre',
];

// Premier avis Google assez parlant pour être cité près du formulaire.
const pickQuote = (reviews = []) => {
  const r = reviews.find((x) => (x.text || '').trim().length >= 60);
  if (!r) return null;
  const text = r.text.trim().replace(/\s+/g, ' ');
  const short = text.length > 170 ? `${text.slice(0, 170).replace(/\s+\S*$/, '')}…` : text;
  const [first, ...rest] = (r.author_name || '').trim().split(/\s+/);
  const author = rest.length ? `${first} ${rest.map((w) => `${w.charAt(0)}.`).join(' ')}` : first;
  return { text: short, author };
};
const FIELD_CLASS = 'input-elegant border-coffee/20 focus:border-gold bg-white';

const ContactPage = () => {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [consent, setConsent] = useState(false);
  const [reviews, setReviews] = useState(null);

  useEffect(() => {
    let active = true;
    axios
      .get(`${API}/google-reviews`)
      .then((res) => active && setReviews(res.data))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const hasReviews = reviews?.configured && Array.isArray(reviews.reviews) && reviews.reviews.length > 0;
  const rating = Number(hasReviews && reviews.rating ? reviews.rating : 5).toFixed(1).replace('.', ',');
  const total = hasReviews ? reviews.total_ratings || reviews.reviews.length : null;
  const quote = hasReviews ? pickQuote(reviews.reviews) : null;
  const dateUnknown = formData.wedding_date === DATE_UNKNOWN;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!consent) return;
    setIsSubmitting(true);

    try {
      await axios.post(`${API}/contact`, formData);
      setIsSubmitted(true);
      toast.success('Message envoyé avec succès !');
      setFormData(EMPTY_FORM);
      setConsent(false);
    } catch (error) {
      console.error('Error submitting form:', error);
      toast.error('Une erreur est survenue. Veuillez réessayer.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div data-testid="contact-page" className="pt-20">
      <Seo
        title="Contact — Léomentia Event | Réservez votre appel découverte"
        description="Parlons de votre mariage. Contactez Virginie, wedding planner & designer, ou réservez directement un appel découverte offert de 20 minutes, sans engagement."
        path="/contact"
      />
      {/* Hero */}
      <section className="pt-8 pb-8 lg:pt-14 lg:pb-12 bg-cream">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-3 block">
            Contact
          </span>
          <h1 className="font-cormorant text-4xl sm:text-5xl lg:text-6xl text-coffee mb-4">
            Parlons de votre mariage
          </h1>
          <p className="font-poppins text-lg text-coffee/70 max-w-2xl mx-auto">
            Vous avez un projet ? Une question ? Écrivez-moi, ou réservez
            directement un appel découverte offert de 20 minutes.
          </p>
          <div data-testid="contact-virginie" className="mt-6 inline-flex items-center gap-4 text-left bg-white/70 border border-gold/20 rounded-full pl-2 pr-6 py-2">
            <div className="w-16 h-16 rounded-full overflow-hidden flex-shrink-0">
              <img
                src="/images/virginie-portrait.webp"
                alt="Virginie, wedding planner de Léomentia Event"
                width="64"
                height="64"
                className="w-full h-full object-cover"
              />
            </div>
            <p className="font-poppins text-sm text-coffee/80 leading-snug">
              C'est moi, <strong className="text-coffee">Virginie</strong>, qui vous réponds
              <br className="hidden sm:block" /> personnellement, sous 48&nbsp;h (jours ouvrés).
            </p>
          </div>
        </div>
      </section>

      {/* Contact Section : formulaire d'abord, coordonnées ensuite */}
      <section className="pt-10 pb-16 lg:pt-16 lg:pb-24 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">
            {/* Contact Form */}
            <div id="formulaire" className="scroll-mt-24">
              <h2 className="font-cormorant text-3xl text-coffee mb-6">
                Envoyez-moi un message
              </h2>

              <div data-testid="contact-trust" className="mb-8 rounded-lg border border-gold/20 bg-cream/60 p-5 space-y-4">
                <ul className="flex flex-wrap gap-x-6 gap-y-2 font-poppins text-sm text-coffee/80">
                  <li className="flex items-center gap-2">
                    <span className="flex" aria-hidden="true">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className="w-4 h-4 text-gold fill-gold" strokeWidth={1.5} />
                      ))}
                    </span>
                    <Link to="/temoignages" className="hover:text-gold underline-offset-2 hover:underline">
                      {rating}/5 sur Google{total ? ` (${total} avis)` : ''}
                    </Link>
                  </li>
                  <li className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gold" strokeWidth={1.5} />
                    Réponse sous 48&nbsp;h (jours ouvrés)
                  </li>
                  <li className="flex items-center gap-2">
                    <Euro className="w-4 h-4 text-gold" strokeWidth={1.5} />
                    <Link to="/services" className="hover:text-gold underline-offset-2 hover:underline">
                      Accompagnements à partir de 1&nbsp;200&nbsp;€
                    </Link>
                  </li>
                </ul>
                {quote && (
                  <figure data-testid="contact-quote" className="border-l-2 border-gold pl-4">
                    <blockquote className="font-cormorant italic text-lg text-coffee leading-snug">
                      « {quote.text} »
                    </blockquote>
                    {quote.author && (
                      <figcaption className="font-poppins text-xs text-coffee/60 mt-1">
                        {quote.author}, avis Google
                      </figcaption>
                    )}
                  </figure>
                )}
              </div>

              {isSubmitted ? (
                <Card className="bg-cream border-gold/20">
                  <CardContent className="p-12 text-center">
                    <div className="w-20 h-20 rounded-full bg-gold/20 flex items-center justify-center mx-auto mb-6">
                      <CheckCircle
                        className="w-10 h-10 text-gold"
                        strokeWidth={1.5}
                      />
                    </div>
                    <h3 className="font-cormorant text-2xl text-coffee mb-4">
                      Message envoyé !
                    </h3>
                    <p className="font-poppins text-coffee/70 mb-6">
                      Merci pour votre message. Je vous répondrai dans les plus
                      brefs délais.
                    </p>
                    <Button
                      onClick={() => setIsSubmitted(false)}
                      variant="outline"
                      className="border-coffee text-coffee hover:bg-coffee hover:text-white"
                    >
                      Envoyer un autre message
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <form onSubmit={handleSubmit} data-testid="contact-form" className="space-y-6">
                  {/* Champ piège pour les robots, invisible pour les visiteurs */}
                  <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
                    <label htmlFor="contact-website">Ne pas remplir</label>
                    <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" value={formData.website} onChange={handleChange} />
                  </div>
                  <p data-testid="required-fields-note" className="font-poppins text-sm text-coffee/70">
                    Les champs marqués d'un <span className="text-gold">*</span> sont obligatoires.
                  </p>

                  <div className="space-y-2">
                    <Label htmlFor="name" className="font-poppins text-coffee">
                      Prénom <span className="text-gold">*</span>
                    </Label>
                    <Input id="name" name="name" data-testid="input-name" autoComplete="given-name" value={formData.name} onChange={handleChange} required className={FIELD_CLASS} placeholder="Votre prénom" />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email" className="font-poppins text-coffee">
                      E-mail <span className="text-gold">*</span>
                    </Label>
                    <Input id="email" name="email" type="email" data-testid="input-email" autoComplete="email" value={formData.email} onChange={handleChange} required className={FIELD_CLASS} placeholder="votre@email.com" />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone" className="font-poppins text-coffee">
                      Téléphone <span className="text-coffee/70 font-normal">(optionnel)</span>
                    </Label>
                    <Input id="phone" name="phone" type="tel" data-testid="input-phone" autoComplete="tel" value={formData.phone} onChange={handleChange} className={FIELD_CLASS} placeholder="06 12 34 56 78" />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="wedding_date" className="font-poppins text-coffee">
                      Date de l'événement <span className="text-coffee/70 font-normal">(optionnel)</span>
                    </Label>
                    <Input
                      id="wedding_date"
                      name="wedding_date"
                      data-testid="input-wedding-date"
                      value={dateUnknown ? '' : formData.wedding_date}
                      onChange={handleChange}
                      disabled={dateUnknown}
                      className={`${FIELD_CLASS} disabled:opacity-50`}
                      placeholder="ex. 12 juin 2027, ou été 2027"
                    />
                    <label className="flex items-center gap-2 font-poppins text-sm text-coffee/70 cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid="wedding-date-unknown"
                        checked={dateUnknown}
                        onChange={(e) =>
                          setFormData((prev) => ({ ...prev, wedding_date: e.target.checked ? DATE_UNKNOWN : '' }))
                        }
                        className="h-4 w-4 accent-gold cursor-pointer"
                      />
                      Pas encore fixée : aucun souci, on en parle ensemble
                    </label>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="source" className="font-poppins text-coffee">
                      Comment m'avez-vous connue ? <span className="text-coffee/70 font-normal">(optionnel)</span>
                    </Label>
                    <select
                      id="source"
                      name="source"
                      data-testid="input-source"
                      value={formData.source}
                      onChange={handleChange}
                      className={`${FIELD_CLASS} flex h-10 w-full rounded-md border px-3 py-2 font-poppins text-sm text-coffee`}
                    >
                      <option value="">Choisir…</option>
                      {SOURCES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="message" className="font-poppins text-coffee">
                      Votre message <span className="text-gold">*</span>
                    </Label>
                    <Textarea id="message" name="message" data-testid="input-message" value={formData.message} onChange={handleChange} required rows={6} className={`${FIELD_CLASS} resize-none`} placeholder="Parlez-moi de votre projet : lieu, nombre d'invités, envies… Quelques mots suffisent." />
                  </div>

                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      id="consent"
                      data-testid="consent-checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="mt-1 h-4 w-4 flex-shrink-0 accent-gold cursor-pointer"
                    />
                    <Label
                      htmlFor="consent"
                      className="font-poppins text-sm text-coffee/70 leading-relaxed cursor-pointer"
                    >
                      J'accepte que les informations saisies dans ce formulaire
                      soient utilisées pour me recontacter dans le cadre de ma
                      demande.{' '}
                      <Link
                        to="/politique-de-confidentialite"
                        data-testid="consent-learn-more"
                        className="text-gold underline hover:text-gold-dark"
                      >
                        En savoir plus
                      </Link>
                    </Label>
                  </div>

                  <Button
                    type="submit"
                    data-testid="submit-contact-form"
                    disabled={isSubmitting || !consent}
                    className="bg-gold hover:bg-gold-dark text-white font-poppins text-sm uppercase tracking-wider px-8 py-3 w-full sm:w-auto disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? (
                      'Envoi en cours...'
                    ) : (
                      <>
                        Envoyer le message
                        <Send className="w-4 h-4 ml-2" strokeWidth={1.5} />
                      </>
                    )}
                  </Button>

                  <p data-testid="contact-call-alt" className="font-poppins text-sm text-coffee/70 pt-2">
                    Vous préférez en parler de vive voix ?{' '}
                    <a href="#rendez-vous" className="inline-flex items-center gap-1 text-gold underline hover:text-gold-dark">
                      <CalendarHeart className="w-4 h-4" strokeWidth={1.5} />
                      Appel découverte offert, 20 min, sans engagement
                    </a>
                  </p>
                </form>
              )}
            </div>
            {/* Contact Info */}
            <div>
              <h2 className="font-cormorant text-3xl text-coffee mb-8">
                Mes coordonnées
              </h2>

              <div className="space-y-6 mb-12">
                <a
                  href="tel:0661865155"
                  className="flex items-start p-4 rounded-lg hover:bg-cream transition-colors group"
                >
                  <div className="w-12 h-12 rounded-full bg-gold/10 flex items-center justify-center mr-4 flex-shrink-0 group-hover:bg-gold/20 transition-colors">
                    <Phone className="w-5 h-5 text-gold" strokeWidth={1.5} />
                  </div>
                  <div>
                    <p className="font-poppins font-medium text-coffee mb-1">
                      Téléphone
                    </p>
                    <p className="font-poppins text-coffee/70">06 61 86 51 55</p>
                  </div>
                </a>

                <a
                  href="mailto:contact@leomentia-event.fr"
                  className="flex items-start p-4 rounded-lg hover:bg-cream transition-colors group"
                >
                  <div className="w-12 h-12 rounded-full bg-gold/10 flex items-center justify-center mr-4 flex-shrink-0 group-hover:bg-gold/20 transition-colors">
                    <Mail className="w-5 h-5 text-gold" strokeWidth={1.5} />
                  </div>
                  <div>
                    <p className="font-poppins font-medium text-coffee mb-1">
                      Email
                    </p>
                    <p className="font-poppins text-coffee/70">
                      contact@leomentia-event.fr
                    </p>
                  </div>
                </a>

                <div className="flex items-start p-4">
                  <div className="w-12 h-12 rounded-full bg-gold/10 flex items-center justify-center mr-4 flex-shrink-0">
                    <MapPin className="w-5 h-5 text-gold" strokeWidth={1.5} />
                  </div>
                  <div>
                    <p className="font-poppins font-medium text-coffee mb-1">
                      Zone d'intervention
                    </p>
                    <p data-testid="contact-area" className="font-poppins text-coffee/70">
                      Valenciennes &amp; Hauts-de-France. Je me déplace chez vous
                      et sur votre lieu de réception.
                    </p>
                  </div>
                </div>

                <div className="flex items-start p-4">
                  <div className="w-12 h-12 rounded-full bg-gold/10 flex items-center justify-center mr-4 flex-shrink-0">
                    <Clock className="w-5 h-5 text-gold" strokeWidth={1.5} />
                  </div>
                  <div>
                    <p className="font-poppins font-medium text-coffee mb-1">
                      Disponibilité
                    </p>
                    <p className="font-poppins text-coffee/70">
                      Du lundi au samedi, 9h - 19h
                    </p>
                  </div>
                </div>
              </div>


              {/* Calendly CTA */}
              <Card className="bg-coffee border-none">
                <CardContent className="p-8 text-center">
                  <h3 className="font-cormorant text-2xl text-peach mb-4">
                    Préférez un appel ?
                  </h3>
                  <p className="font-poppins text-cream/80 mb-6">
                    Appel découverte offert, 20 min, sans engagement : choisissez
                    directement le créneau qui vous convient.
                  </p>
                  <a href="#rendez-vous">
                    <Button
                      data-testid="cta-calendly-contact"
                      className="bg-peach hover:bg-peach-light text-coffee font-poppins text-sm uppercase tracking-wider px-8 py-3 w-full"
                    >
                      Réserver un appel découverte
                    </Button>
                  </a>
                </CardContent>
              </Card>
            </div>

          </div>
        </div>
      </section>

      {/* Calendly Embed Section */}
      <section id="rendez-vous" data-testid="calendly-embed-section" className="py-16 lg:py-24 bg-coffee grain relative scroll-mt-20">
        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <span className="font-poppins text-peach text-sm uppercase tracking-[0.2em] mb-4 block">
              Prise de rendez-vous
            </span>
            <h2 className="font-cormorant text-3xl sm:text-4xl text-white mb-4">
              Réservez votre appel découverte
            </h2>
            <p className="font-poppins text-cream/80 max-w-2xl mx-auto">
              Appel découverte offert, 20 min, sans engagement : choisissez
              directement le créneau qui vous convient, par téléphone ou en visio.
            </p>
          </div>
          <div className="rounded-lg overflow-hidden bg-cream shadow-xl">
            <iframe
              data-testid="calendly-iframe"
              src="https://calendly.com/virginie-bocquelet-pro/rdv-avec-virginie-de-leomentia?hide_gdpr_banner=1&background_color=eeeaea&primary_color=36381a&text_color=3d211a"
              title="Réserver un appel découverte de 20 minutes avec Virginie - Léomentia Event"
              className="w-full"
              style={{ height: '720px', border: 'none' }}
              loading="lazy"
            />
          </div>
        </div>
      </section>

      {/* Map/Links Section */}
      <section className="py-16 lg:py-24 bg-cream">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="font-cormorant text-3xl text-coffee mb-6">
            Retrouvez-moi aussi sur
          </h2>
          <div className="flex flex-wrap justify-center gap-4">
            <a
              href="https://taplink.cc/virginie.leomentia"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="link-taplink"
              className="inline-flex items-center font-poppins text-coffee bg-white border border-coffee/20 px-6 py-3 rounded-lg hover:border-gold hover:text-gold transition-colors"
            >
              Mon Taplink
            </a>
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="link-instagram"
              className="inline-flex items-center font-poppins text-coffee bg-white border border-coffee/20 px-6 py-3 rounded-lg hover:border-gold hover:text-gold transition-colors"
            >
              Instagram
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noopener noreferrer"
              data-testid="link-facebook"
              className="inline-flex items-center font-poppins text-coffee bg-white border border-coffee/20 px-6 py-3 rounded-lg hover:border-gold hover:text-gold transition-colors"
            >
              Facebook
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};

export default ContactPage;
