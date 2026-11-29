import { Seo } from '@/components/Seo';
import GuideOffer from '@/components/GuideOffer';
import ContactCta from '@/components/ContactCta';

// Page dédiée au rétroplanning offert : lien à partager (Instagram, bio, QR code…).
const GuidePage = () => (
  <div data-testid="guide-page" className="pt-20">
    <Seo
      title="Rétroplanning de mariage offert (PDF) — Léomentia Event"
      description="Recevez gratuitement le rétroplanning de mariage de Virginie, wedding planner à Valenciennes : toutes les étapes à prévoir, de 2 ans avant jusqu'au jour J."
      path="/retroplanning-mariage"
      image="/images/retroplanning-couverture.webp"
    />
    <section className="pt-10 pb-4 lg:pt-16 bg-cream">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-3 block">
          Guide offert
        </span>
        <h1 className="font-cormorant text-4xl sm:text-5xl lg:text-6xl text-coffee mb-4">
          Organiser son mariage, étape par étape
        </h1>
        <p className="font-poppins text-lg text-coffee/70 max-w-2xl mx-auto">
          Lieu, prestataires, tenues, papeterie… Mon rétroplanning vous dit quoi réserver et à quel
          moment, pour avancer sereinement sans rien oublier.
        </p>
      </div>
    </section>

    <GuideOffer id="retroplanning" headingLevel="h2" />

    <section className="py-16 lg:py-24 bg-white">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-10 items-center">
        <img
          src="/images/retroplanning-apercu.webp"
          alt="Aperçu du rétroplanning de mariage : les étapes de 2 ans avant au jour J"
          width="640"
          height="900"
          loading="lazy"
          className="w-full max-w-sm mx-auto rounded-md shadow-xl border border-coffee/10"
        />
        <div>
          <h2 className="font-cormorant text-3xl text-coffee mb-4">Ce que vous y trouverez</h2>
          <ul className="space-y-3 font-poppins text-coffee/80">
            <li><strong className="text-coffee">2 ans à 18 mois avant :</strong> le lieu, le photographe, le traiteur, l&apos;animation.</li>
            <li><strong className="text-coffee">18 à 12 mois avant :</strong> les tenues, le fleuriste, la cérémonie, le gâteau, la coiffure et le maquillage.</li>
            <li><strong className="text-coffee">12 à 6 mois avant :</strong> les invitations, l&apos;hébergement, les alliances, les dégustations.</li>
            <li><strong className="text-coffee">6 mois au jour J :</strong> la papeterie, la confirmation des invités, les derniers essayages et la mise en place.</li>
          </ul>
        </div>
      </div>
    </section>

    <ContactCta
      title="Envie d'être accompagnés ?"
      text="Le rétroplanning vous donne les étapes ; je peux aussi les porter avec vous. Écrivez-moi ou réservez un appel découverte offert de 20 minutes."
      testId="cta-contact-guide"
    />
  </div>
);

export default GuidePage;
