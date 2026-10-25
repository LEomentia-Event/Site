import { MapPin } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

export const HOME_FAQ = [
  {
    question: 'Combien coûte une wedding planner à Valenciennes ?',
    answer:
      "Mes accompagnements démarrent à partir de 1 200 € pour la coordination jour J. L'organisation partielle & design démarre à 2 900 € et l'organisation complète à 4 500 €. Le tarif dépend de la formule choisie et de l'ampleur du projet ; l'appel découverte gratuit permet de cadrer votre besoin.",
  },
  {
    question: 'Quelle différence entre organisation complète, partielle et coordination jour J ?',
    answer:
      "L'organisation complète couvre tout le projet, de la recherche des prestataires au jour J. L'organisation partielle (avec design) finalise un projet déjà commencé. La coordination jour J sécurise le déroulé, avec une prise en main 2 mois avant.",
  },
  {
    question: 'Combien de temps à l’avance faut-il vous contacter ?',
    answer:
      "Idéalement 12 à 18 mois avant le mariage pour une organisation complète, 6 à 12 mois pour une organisation partielle, et 3 à 6 mois pour la coordination jour J. Même si la date approche, contactez-moi : je vous dirai honnêtement ce qui reste possible.",
  },
  {
    question: 'Intervenez-vous en dehors de Valenciennes ?',
    answer:
      "Oui. Je me déplace sans frais dans un rayon de 50 km autour de Valenciennes. Au-delà, dans le Nord, le Pas-de-Calais, l'Aisne ou ailleurs en France, les frais de déplacement sont établis sur devis.",
  },
  {
    question: 'Comment se passe l’appel découverte ?',
    answer:
      "C'est un échange gratuit et sans engagement de 30 à 45 minutes, par téléphone ou en visio. Vous me présentez votre projet, votre budget et vos attentes, puis je vous propose la formule la plus adaptée.",
  },
  {
    question: "Pouvez-vous m'aider si j'ai déjà réservé certains prestataires ?",
    answer:
      "Oui, c'est le rôle de l'organisation partielle : audit de l'existant, coordination des prestataires déjà réservés et création de la scénographie.",
  },
];

export const homeFaqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: HOME_FAQ.map((f) => ({
    '@type': 'Question',
    name: f.question,
    acceptedAnswer: { '@type': 'Answer', text: f.answer },
  })),
};

export const HomeFaq = () => (
  <section data-testid="home-faq-section" className="py-24 lg:py-32 bg-white">
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-12">
        <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-4 block">FAQ</span>
        <h2 className="font-cormorant text-3xl sm:text-4xl lg:text-5xl text-coffee mb-4">
          Questions fréquentes sur l'organisation d'un mariage
        </h2>
        <div className="section-divider mt-6"></div>
      </div>
      <Accordion type="single" collapsible className="space-y-3">
        {HOME_FAQ.map((f, i) => (
          <AccordionItem
            key={f.question}
            value={`faq-${i}`}
            data-testid={`home-faq-item-${i}`}
            className="border border-coffee/10 rounded-lg px-5 bg-cream/40"
          >
            <AccordionTrigger className="font-cormorant text-xl text-coffee text-left hover:no-underline">
              {f.question}
            </AccordionTrigger>
            <AccordionContent className="font-poppins text-coffee/75 leading-relaxed">{f.answer}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      <div data-testid="service-area" className="mt-16 flex items-start gap-4 rounded-lg border border-gold/30 bg-cream/60 p-6">
        <MapPin className="w-6 h-6 text-gold flex-shrink-0 mt-0.5" strokeWidth={1.5} />
        <div>
          <h3 className="font-cormorant text-2xl text-coffee mb-2">Zone d'intervention</h3>
          <p className="font-poppins text-coffee/75 leading-relaxed">
            J'interviens à Valenciennes, dans le Nord (Lille, Douai, Cambrai, Maubeuge, Dunkerque…), le
            Pas-de-Calais et l'Aisne, ainsi qu'ailleurs en France sur demande.
          </p>
        </div>
      </div>
    </div>
  </section>
);

export default HomeFaq;
