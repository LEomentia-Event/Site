import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Copy } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { adminApi, errorText } from '@/lib/adminApi';

const STEPS = [
  'Ouvrez votre questionnaire dans Google Forms (mode modification).',
  'Cliquez sur les 3 points ⋮ en haut à droite, puis « Éditeur de scripts » (Apps Script).',
  'Effacez le contenu existant, collez le script ci-dessous puis cliquez sur « Enregistrer » (icône disquette).',
  'Dans le menu de gauche, cliquez sur l\'horloge « Déclencheurs », puis « + Ajouter un déclencheur ».',
  'Choisissez : fonction « onFormSubmit », source « Du formulaire », type « Lors de l\'envoi du formulaire », puis Enregistrer.',
  'Autorisez l\'accès avec votre compte Google. Si Google affiche un avertissement : « Paramètres avancés » puis « Accéder au projet ».',
];

const Stat = ({ label, value, testid }) => (
  <div className="bg-white rounded-lg border border-coffee/10 p-3 text-center">
    <p data-testid={testid} className="font-cormorant text-3xl text-coffee">{value ?? '–'}</p>
    <p className="font-poppins text-xs text-coffee/60">{label}</p>
  </div>
);

export default function QuestionnaireDialog({ open, onOpenChange }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    if (open) adminApi.get('/questionnaire-script').then((r) => setData(r.data)).catch((e) => toast.error(errorText(e)));
  }, [open]);

  const copy = async () => {
    await navigator.clipboard.writeText(data.script);
    toast.success('Script copié !');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-cream max-h-[90vh] overflow-y-auto" data-testid="questionnaire-dialog">
        <DialogTitle className="font-cormorant text-3xl text-coffee">Relance questionnaire</DialogTitle>
        <DialogDescription className="font-poppins text-sm text-coffee/60">
          48 h après une demande de contact, un rappel est envoyé automatiquement aux prospects qui n'ont pas encore rempli le questionnaire. Pour que le site sache qui l'a rempli, connectez votre Google Form une seule fois :
        </DialogDescription>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Stat label="En attente" value={data?.stats.pending} testid="q-stat-pending" />
          <Stat label="Rappels envoyés" value={data?.stats.reminded} testid="q-stat-reminded" />
          <Stat label="Questionnaires remplis" value={data?.stats.completed} testid="q-stat-completed" />
          <Stat label="Réponses reçues" value={data?.stats.responses} testid="q-stat-responses" />
        </div>
        <ol className="list-decimal pl-5 space-y-2 font-poppins text-sm text-coffee/80">
          {STEPS.map((s) => <li key={s}>{s}</li>)}
        </ol>
        <div className="relative">
          <pre data-testid="questionnaire-script" className="bg-coffee text-cream text-xs rounded-lg p-4 overflow-x-auto max-h-64">{data?.script || 'Chargement…'}</pre>
          <Button data-testid="questionnaire-copy-btn" size="sm" onClick={copy} disabled={!data} className="absolute top-2 right-2 bg-gold hover:bg-gold/90 text-white">
            <Copy className="w-4 h-4 mr-1" />Copier
          </Button>
        </div>
        <p className="font-poppins text-xs text-coffee/60">
          Ce script contient une clé privée : ne le partagez pas. Test : une fois le site en ligne, remplissez le questionnaire avec votre e-mail, le compteur « Réponses reçues » augmente.
        </p>
      </DialogContent>
    </Dialog>
  );
}
