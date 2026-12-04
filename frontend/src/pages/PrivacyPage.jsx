import ContactCta from '@/components/ContactCta';
import { Seo } from '@/components/Seo';

const Section = ({ title, children }) => (
  <div className="mb-10">
    <h2 className="font-cormorant text-2xl sm:text-3xl text-coffee mb-4">
      {title}
    </h2>
    <div className="font-poppins text-coffee/75 leading-relaxed space-y-3">
      {children}
    </div>
  </div>
);

const PrivacyPage = () => {
  return (
    <div data-testid="privacy-page" className="pt-20">
      <Seo
        title="Politique de confidentialité — Léomentia Event"
        description="Politique de confidentialité de Léomentia Event : données collectées, finalités, durée de conservation, destinataires, vos droits et information sur les cookies."
        path="/politique-de-confidentialite"
      />
      <section className="py-20 lg:py-28 bg-cream">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-4 block">
            Confidentialité
          </span>
          <h1 className="font-cormorant text-4xl sm:text-5xl text-coffee">
            Politique de confidentialité
          </h1>
        </div>
      </section>

      <section className="py-16 lg:py-24 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <p className="font-poppins text-coffee/75 leading-relaxed mb-12">
            La présente politique de confidentialité décrit la manière dont vos
            données personnelles sont collectées et traitées lorsque vous
            utilisez le site Léomentia Event, conformément au Règlement Général
            sur la Protection des Données (RGPD).
          </p>

          <Section title="Responsable du traitement">
            <p>
              LEOMENTIA (Léomentia Event), entrepreneur individuel — identité complète dans les mentions légales.
              <br />
              39 rue Émile Zola, 59135 Bellaing.
            </p>
          </Section>

          <Section title="Finalité de la collecte">
            <p>
              Les données que vous transmettez via le formulaire de contact sont
              collectées dans le seul but de répondre à vos demandes de contact
              et de devis.
            </p>
            <p>
              Si vous demandez le rétroplanning de mariage offert, votre prénom
              et votre adresse email servent à vous l'envoyer, puis à vous
              adresser 3 emails de conseils sur 2 semaines (le dernier vous
              propose un appel découverte). Cet envoi repose sur votre
              consentement : chaque email contient un lien de désinscription en
              un clic, et la série s'arrête d'elle-même si vous m'écrivez via le
              formulaire de contact.
            </p>
          </Section>

          <Section title="Données collectées">
            <p>
              Dans le cadre de votre demande, les données suivantes peuvent être
              collectées : nom, adresse email, numéro de téléphone, date du
              mariage, la façon dont vous avez connu Léomentia Event et le
              contenu de votre message. Pour le rétroplanning : prénom et adresse
              email.
            </p>
          </Section>

          <Section title="Durée de conservation">
            <p>
              Vos données sont conservées pendant une durée de 3 ans à compter
              de notre dernier contact, puis supprimées.
            </p>
          </Section>

          <Section title="Destinataires des données">
            <p>
              Vos données sont exclusivement destinées à Léomentia Event
              (LEOMENTIA) et ne sont ni cédées ni vendues à des tiers. Les
              emails sont envoyés via le prestataire Brevo (Sendinblue SAS,
              France), qui agit uniquement pour le compte de Léomentia Event.
            </p>
          </Section>

          <Section title="Vos droits">
            <p>
              Conformément à la réglementation, vous disposez d'un droit
              d'accès, de rectification, de suppression et d'opposition
              concernant vos données personnelles.
            </p>
            <p>
              Pour exercer ces droits, vous pouvez nous contacter à l'adresse
              suivante :{' '}
              <a
                href="mailto:contact@leomentia-event.fr"
                className="text-gold hover:underline"
              >
                contact@leomentia-event.fr
              </a>
              .
            </p>
          </Section>

          <Section title="Cookies">
            <p>
              Le site utilise Google Analytics 4 pour mesurer son audience
              (pages visitées, provenance du trafic). Ce cookie n'est déposé
              qu'après votre accord, donné via la bannière affichée lors de
              votre première visite : tant que vous n'avez pas accepté, aucun
              cookie de mesure d'audience n'est posé. Vous pouvez revenir sur
              votre choix à tout moment via le lien « Gérer mes cookies » en
              bas de chaque page.
            </p>
            <p>
              L'adresse IP est anonymisée et aucune donnée n'est partagée avec
              les autres services Google à des fins publicitaires
              (personnalisation des annonces désactivée). Les données
              collectées sont traitées par Google Ireland Limited, susceptibles
              d'être transférées aux États-Unis dans le cadre des clauses
              contractuelles types de Google.
            </p>
            <p>
              Certains contenus proposés par des services tiers (prise de
              rendez-vous Calendly, vidéos hébergées sur Google Drive,
              publications Instagram) peuvent déposer leurs propres cookies
              lorsque vous les affichez ou interagissez avec eux, conformément à
              la politique de confidentialité de chacun de ces services.
            </p>
            <p>
              Lorsque vous réservez un appel découverte, la prise de
              rendez-vous est gérée par Calendly (Calendly, LLC, États-Unis) :
              les informations que vous saisissez (nom, email, créneau choisi)
              sont transmises à Calendly, qui les héberge aux États-Unis. Ce
              transfert est encadré par le Data Privacy Framework UE–États-Unis,
              auquel Calendly est certifié.
            </p>
            <p>
              Les polices de caractères du site sont hébergées sur le site
              lui-même : leur affichage n&apos;envoie aucune donnée à un service
              tiers.
            </p>
          </Section>
        </div>
      </section>
      <ContactCta light testId="cta-contact-privacy" />
    </div>
  );
};

export default PrivacyPage;
