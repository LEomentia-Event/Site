import { Seo } from '@/components/Seo';
import { AboutStory, AboutValues } from '@/components/AboutStory';
import ContactCta from '@/components/ContactCta';
import { aboutPageJsonLd, personJsonLd } from '@/lib/schema';

const AboutPage = () => (
  <div data-testid="about-page" className="pt-20">
    <Seo
      title="À propos de Virginie, wedding planner à Valenciennes — Léomentia Event"
      description="Je suis Virginie, fondatrice de Léomentia Event : ancienne opticienne, formée au métier de wedding planner, j'organise et coordonne des mariages à Valenciennes et dans les Hauts-de-France."
      path="/a-propos"
      image="/images/wedding-planner-valenciennes.webp"
      jsonLd={[aboutPageJsonLd, personJsonLd]}
    />
    <AboutStory headingLevel="h1" className="pt-12 pb-24 lg:pt-20 lg:pb-32" />
    <AboutValues />
    <ContactCta
      light
      testId="cta-contact-about-page"
      title="Et si on faisait connaissance ?"
      text="Racontez-moi votre projet, ou réservez un appel découverte offert de 20 minutes, sans engagement."
    />
  </div>
);

export default AboutPage;
