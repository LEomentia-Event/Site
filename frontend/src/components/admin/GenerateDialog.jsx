import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Sparkles, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { adminApi, errorText, HOTSPOTS } from '@/lib/adminApi';

export default function GenerateDialog({ open, onOpenChange, onDone }) {
  const [url, setUrl] = useState('');
  const [topic, setTopic] = useState('');
  const [hotspot, setHotspot] = useState('none');
  const [running, setRunning] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearInterval(timer.current), []);

  const poll = (jobId) => {
    timer.current = setInterval(async () => {
      try {
        const { data } = await adminApi.get(`/jobs/${jobId}`);
        if (data.status === 'done') {
          clearInterval(timer.current);
          setRunning(false);
          setUrl(''); setTopic(''); setHotspot('none');
          toast.success('Article rédigé ! Relisez-le avant de publier.');
          onDone(data.post_id);
        } else if (data.status === 'error') {
          clearInterval(timer.current);
          setRunning(false);
          toast.error(`La génération a échoué : ${data.error}`);
        }
      } catch (e) {
        clearInterval(timer.current);
        setRunning(false);
        toast.error(errorText(e));
      }
    }, 4000);
  };

  const start = async (e) => {
    e.preventDefault();
    setRunning(true);
    try {
      const { data } = await adminApi.post('/generate', {
        instagram_url: url.trim(), topic: topic.trim(), hotspot: hotspot === 'none' ? null : hotspot,
      });
      poll(data.job_id);
    } catch (err) {
      setRunning(false);
      toast.error(errorText(err));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !running && onOpenChange(v)}>
      <DialogContent className="max-w-lg bg-cream" data-testid="generate-dialog">
        <DialogTitle className="font-cormorant text-3xl text-coffee">Nouvel article IA</DialogTitle>
        <DialogDescription className="font-poppins text-sm text-coffee/60">
          Collez le lien de votre publication Instagram : l'IA rédige un article optimisé SEO & GEO, enregistré en brouillon.
        </DialogDescription>
        <form onSubmit={start} className="space-y-4 mt-2">
          <div className="space-y-2">
            <Label>Lien Instagram (post ou Reel)</Label>
            <Input data-testid="generate-instagram-url" placeholder="https://www.instagram.com/reel/…" value={url} onChange={(e) => setUrl(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Thème ou angle (optionnel)</Label>
            <Input data-testid="generate-topic" placeholder="ex : plan de table de mariage" value={topic} onChange={(e) => setTopic(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Relier à un point de l'image interactive</Label>
            <Select value={hotspot} onValueChange={setHotspot}>
              <SelectTrigger data-testid="generate-hotspot"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Aucun</SelectItem>
                {Object.entries(HOTSPOTS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button data-testid="generate-submit" type="submit" disabled={running || (!url && !topic && hotspot === 'none')} className="w-full bg-gold hover:bg-gold/90 text-white">
            {running ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Rédaction en cours (1 à 2 min)…</> : <><Sparkles className="w-4 h-4 mr-2" />Rédiger l'article</>}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
