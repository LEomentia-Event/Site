import ContactCta from '@/components/ContactCta';
import { Seo } from '@/components/Seo';
import GoogleReviews from '@/components/GoogleReviews';

const TestimonialsPage = () => {
  return (
    <div data-testid="testimonials-page" className="pt-20">
      <Seo
        title="Avis clients — Léomentia Event"
        description="Les avis Google des couples accompagnés par Virginie dans l'organisation de leur mariage. Découvrez leurs retours vérifiés sur Léomentia Event."
        path="/temoignages"
      />
      {/* Hero */}
      <section className="py-24 lg:py-32 bg-cream">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-4 block">
            Avis clients
          </span>
          <h1 className="font-cormorant text-4xl sm:text-5xl lg:text-6xl text-coffee mb-6">
            Ce que disent les mariés
          </h1>
          <p className="font-poppins text-lg text-coffee/70 max-w-2xl mx-auto">
            Des retours authentiques, directement issus de ma fiche Google.
          </p>
        </div>
      </section>

      {/* Avis Google (source unique) */}
      <GoogleReviews />

      {/* CTA */}
      <ContactCta
        testId="cta-contact-testimonials"
        title="Prêts à vivre votre plus belle journée ?"
        text="Rejoignez les couples qui m'ont fait confiance pour leur mariage : écrivez-moi ou réservez un appel découverte offert de 20 minutes."
      />
    </div>
  );
};

export default TestimonialsPage;
