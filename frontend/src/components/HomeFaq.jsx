import { MapPin } from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

export const HOME_FAQ = [
  {
    question: 'Combien coûte une wedding planner à Valenciennes ?',
    answer:
      "Mes accompagnements démarrent à partir de 1 200 €, avec la formule coordination jour J. Le tarif final dépend de la formule choisie et de votre projet. L'appel découverte est gratuit et permet de cadrer votre besoin.",
  },
  {
    question: 'Quelle différence entre organisation complète, partielle et coordination jour J ?',
    answer:
      "L'organisation complète couvre tout, de la recherche des prestataires au jour J. L'organisation partielle s'appuie sur vos prestataires déjà choisis et je co-construis avec vous la décoration et la scénographie. La coordination jour J sécurise la journée, avec une prise en main idéalement 6 mois avant.",
  },
  {
    question: 'Combien de temps à l’avance faut-il vous contacter ?',
    answer:
      "Idéalement 18 à 24 mois avant le mariage pour une organisation complète, 12 à 18 mois pour une organisation partielle et environ 6 mois pour la coordination jour J. Si la date approche, contactez-moi quand même : je vous dirai ce qui reste possible.",
  },
  {
    question: 'Intervenez-vous en dehors de Valenciennes ?',
    answer:
      "Oui, partout dans les Hauts-de-France : Nord, Pas-de-Calais, Aisne, Somme et Oise (Lille, Douai, Cambrai, Arras, Amiens, Saint-Quentin…). Le déplacement est offert dans un rayon de 50 km autour de Valenciennes ; au-delà, les frais sont établis sur devis.",
  },
  {
    question: 'Comment se passe l’appel découverte ?',
    answer:
      "C'est un appel gratuit et sans engagement de 20 minutes, par téléphone ou en visio, à réserver en ligne. Vous me présentez votre projet, votre budget et vos envies, puis je vous conseille la formule la plus adaptée.",
  },
  {
    question: "Organisez-vous d'autres événements que les mariages ?",
    answer:
      "Oui. Le mariage reste mon cœur de métier, mais j'accompagne aussi des événements privés : anniversaires, baptêmes, baby showers, départs en retraite, fiançailles… avec la même méthode et le même soin du détail. Chaque projet fait l'objet d'un devis personnalisé.",
  },
  {
    question: "Pouvez-vous m'aider si j'ai déjà réservé certains prestataires ?",
    answer:
      "Oui, c'est le rôle de l'organisation partielle : je reprends l'existant, coordonne vos prestataires et crée la scénographie. En organisation complète, mon prix ne dépend pas du nombre de prestataires. Et la coordination jour J vous laisse être les invités d'honneur de votre mariage.",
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

export const FaqList = ({ testId = 'home-faq' }) => (
  <Accordion type="single" collapsible className="w-full" data-testid={`${testId}-list`}>
    {HOME_FAQ.map((f, i) => (
      <AccordionItem key={f.question} value={`faq-${i}`} data-testid={`${testId}-item-${i}`} className="border-coffee/15">
        <AccordionTrigger className="font-cormorant text-xl text-coffee text-left hover:no-underline hover:text-gold">
          {f.question}
        </AccordionTrigger>
        {/* forceMount: answers stay in the HTML (SEO / AI crawlers) even when collapsed. */}
        <AccordionContent forceMount className="font-poppins text-coffee/75 leading-relaxed">{f.answer}</AccordionContent>
      </AccordionItem>
    ))}
  </Accordion>
);

export const HomeFaq = () => (
  <section data-testid="home-faq-section" className="py-24 lg:py-32 bg-white">
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-12">
        <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-4 block">FAQ</span>
        <h2 className="font-cormorant text-4xl sm:text-5xl text-coffee">
          Questions fréquentes sur l'organisation d'un mariage
        </h2>
        <div className="section-divider mt-6"></div>
      </div>

      <FaqList />

      <div data-testid="service-area" className="mt-16 rounded-lg border border-coffee/10 bg-cream/60 p-8">
        <div className="flex items-start gap-4">
          <MapPin className="w-6 h-6 text-gold shrink-0 mt-1" strokeWidth={1.5} />
          <div>
            <h3 className="font-cormorant text-2xl text-coffee mb-2">Zone d'intervention</h3>
            <p className="font-poppins text-coffee/75 leading-relaxed">
              J'interviens à Valenciennes et dans tous les Hauts-de-France : Nord (Lille, Douai, Cambrai,
              Maubeuge, Dunkerque…), Pas-de-Calais, Aisne, Somme et Oise.
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>
);

export default HomeFaq;
