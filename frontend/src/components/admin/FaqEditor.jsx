import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export default function FaqEditor({ faq, onChange }) {
  const update = (i, key, val) => onChange(faq.map((f, j) => (j === i ? { ...f, [key]: val } : f)));

  return (
    <div className="space-y-3" data-testid="faq-editor">
      {faq.map((f, i) => (
        <div key={i} className="bg-cream/60 rounded-lg p-3 space-y-2 border border-coffee/10">
          <div className="flex gap-2">
            <Input data-testid={`faq-question-${i}`} value={f.question} placeholder="Question" onChange={(e) => update(i, 'question', e.target.value)} />
            <Button type="button" variant="outline" size="icon" data-testid={`faq-remove-${i}`} onClick={() => onChange(faq.filter((_, j) => j !== i))}>
              <Trash2 className="w-4 h-4 text-red-600" />
            </Button>
          </div>
          <Textarea data-testid={`faq-answer-${i}`} rows={3} value={f.answer} placeholder="Réponse" onChange={(e) => update(i, 'answer', e.target.value)} />
        </div>
      ))}
      <Button type="button" variant="outline" data-testid="faq-add" onClick={() => onChange([...faq, { question: '', answer: '' }])}>
        <Plus className="w-4 h-4 mr-2" />Ajouter une question
      </Button>
    </div>
  );
}
