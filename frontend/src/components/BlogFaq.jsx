import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';

export const BlogFaq = ({ faq = [] }) => {
  const items = faq.filter((f) => f.question && f.answer);
  if (!items.length) return null;

  return (
    <section className="py-16 lg:py-20 bg-white" data-testid="blog-faq">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-3 block text-center">FAQ</span>
        <h2 className="font-cormorant text-3xl sm:text-4xl text-coffee text-center mb-10">Vos questions, mes réponses</h2>
        <Accordion type="single" collapsible className="space-y-3">
          {items.map((f, i) => (
            <AccordionItem key={i} value={`faq-${i}`} data-testid={`blog-faq-item-${i}`} className="bg-cream/60 rounded-lg border border-coffee/10 px-5">
              <AccordionTrigger className="font-cormorant text-xl text-coffee text-left hover:no-underline">{f.question}</AccordionTrigger>
              <AccordionContent forceMount className="font-poppins text-coffee/75 leading-relaxed">{f.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
};

export default BlogFaq;
