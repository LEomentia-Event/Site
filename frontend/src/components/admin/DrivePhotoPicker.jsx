import { useEffect, useState } from 'react';
import axios from 'axios';
import { Check } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { API } from '@/lib/adminApi';

export default function DrivePhotoPicker({ open, onOpenChange, multiple = false, selected = [], onConfirm }) {
  const [albums, setAlbums] = useState([]);
  const [albumIdx, setAlbumIdx] = useState(0);
  const [picked, setPicked] = useState(selected);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPicked(selected);
    if (!albums.length) {
      setError(false);
      axios.get(`${API}/drive/albums`).then((r) => setAlbums(r.data.albums || [])).catch(() => setError(true));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const toggle = (url) => {
    if (!multiple) return onConfirm([url]);
    setPicked((p) => (p.includes(url) ? p.filter((u) => u !== url) : [...p, url]));
  };

  const images = albums[albumIdx]?.images || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl bg-cream max-h-[90vh] overflow-y-auto" data-testid="drive-picker">
        <DialogTitle className="font-cormorant text-2xl text-coffee">Choisir dans la galerie</DialogTitle>
        <DialogDescription className="font-poppins text-sm text-coffee/60">
          {multiple ? 'Sélectionnez plusieurs photos puis validez.' : 'Cliquez sur une photo pour la choisir.'}
        </DialogDescription>
        <div className="flex flex-wrap gap-2">
          {albums.map((a, i) => (
            <button key={a.id} type="button" data-testid={`picker-album-${i}`} onClick={() => setAlbumIdx(i)}
              className={`px-3 py-1 rounded-full text-sm font-poppins border transition-colors ${i === albumIdx ? 'bg-coffee text-cream border-coffee' : 'border-coffee/20 text-coffee hover:bg-white'}`}>
              {a.name}
            </button>
          ))}
        </div>
        {!albums.length && (
          <p data-testid="picker-status" className="font-poppins text-sm text-coffee/60">
            {error ? 'Impossible de charger la galerie Google Drive. Réessayez dans un instant.' : 'Chargement de la galerie…'}
          </p>
        )}
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
          {images.map((img, i) => {
            const on = picked.includes(img.full);
            return (
              <button key={img.id} type="button" data-testid={`picker-photo-${i}`} onClick={() => toggle(img.full)}
                className={`relative aspect-square rounded-lg overflow-hidden ring-2 transition-all ${on ? 'ring-gold' : 'ring-transparent hover:ring-coffee/30'}`}>
                <img src={img.thumb} alt={img.name} loading="lazy" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                {on && <span className="absolute top-1 right-1 w-6 h-6 rounded-full bg-gold flex items-center justify-center"><Check className="w-4 h-4 text-white" /></span>}
              </button>
            );
          })}
        </div>
        {multiple && (
          <Button data-testid="picker-confirm" onClick={() => onConfirm(picked)} className="bg-coffee text-cream hover:bg-coffee/90">
            Valider ({picked.length} photo{picked.length > 1 ? 's' : ''})
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
