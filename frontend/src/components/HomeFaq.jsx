import { MapPin } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

export const HOME_FAQ = [
  {
    question: 'Combien coûte une wedding planner à Valenciennes ?',
    answer:
      "Mes accompagnements démarrent à partir de 1 200 €. L'appel découverte est gratuit et permet de cadrer votre besoin.",
  },
  {
    question: 'Quelle différence entre organisation complète, partielle et coordination jour J ?',
    answer:
      "L'organisation complète couvre tout le projet, de la recherche des prestataires au jour J. L'organisation partielle (avec design) organise votre journée de mariage avec les prestataires que vous avez déjà sélectionnés, et je co-construis avec vous l'intégralité du projet de décoration et de scénographie de votre mariage. La coordination jour J sécurise le déroulé de la journée, avec une prise en main idéalement 6 mois avant.",
  },
  {
    question: 'Combien de temps à l’avance faut-il vous contacter ?',
    answer:
      "Idéalement 18 à 24 mois avant le mariage pour une organisation complète, 12 à 18 mois pour une organisation partielle, et 3 à 6 mois pour la coordination jour J. Même si la date approche, contactez-moi : je vous dirai honnêtement ce qui reste possible.",
  },
  {
    question: 'Intervenez-vous en dehors de Valenciennes ?',
    answer:
      "Oui, j'interviens uniquement dans les Hauts-de-France. Je me déplace sans frais dans un rayon de 50 km autour de Valenciennes. Au-delà, dans le Nord, le Pas-de-Calais ou l'Aisne, les frais de déplacement sont établis sur devis.",
  },
  {
    question: 'Comment se passe l’appel découverte ?',
    answer:
      "C'est un échange gratuit et sans engagement de 30 à 45 minutes, par téléphone ou en visio. Vous me présentez votre projet, votre budget et vos attentes, puis je vous propose la formule la plus adaptée.",
  },
  {
    question: "Pouvez-vous m'aider si j'ai déjà réservé certains prestataires ?",
    answer:
      "Oui. En organisation complète, cela ne change rien : je ne limite pas le nombre de prestataires, que je recherche pour vous 5, 10 ou 15 prestataires, mon prix reste le même. Si vous avez déjà réservé une partie de vos prestataires, l'organisation partielle est faite pour vous : je reprends l'existant, je coordonne les prestataires déjà réservés et je crée avec vous la scénographie. Et la coordination jour J vous permet d'être sereins le jour de votre mariage, car les mariés sont les invités d'honneur de leur propre mariage.",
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
            Pas-de-Calais et l'Aisne.
          </p>
        </div>
      </div>
    </div>
  </section>
);

export default HomeFaq;
