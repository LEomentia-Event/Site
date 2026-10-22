import { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'sonner';
import { Check, ArrowLeft } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { adminApi, API, errorText } from '@/lib/adminApi';

const small = (url = '') => url.replace(/sz=w\d+/, 'sz=w400');

export default function AlbumCoversDialog({ open, onOpenChange }) {
  const [albums, setAlbums] = useState([]);
  const [current, setCurrent] = useState(null);

  useEffect(() => {
    if (!open) return;
    setCurrent(null);
    axios.get(`${API}/drive/albums`).then((r) => setAlbums(r.data.albums || [])).catch(() => toast.error('Impossible de charger la galerie Google Drive.'));
  }, [open]);

  const choose = async (album, img) => {
    try {
      await adminApi.put('/album-cover', { album_id: album.id, image_id: img.id });
      setAlbums((list) => list.map((a) => (a.id === album.id ? { ...a, cover_id: img.id, cover: img.thumb } : a)));
      toast.success(`Couverture de « ${album.name.trim()} » mise à jour`);
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  const album = albums.find((a) => a.id === current);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl bg-cream max-h-[90vh] overflow-y-auto" data-testid="album-covers-dialog">
        <DialogTitle className="font-cormorant text-3xl text-coffee">
          {album ? album.name : 'Couvertures de la galerie'}
        </DialogTitle>
        <DialogDescription className="font-poppins text-sm text-coffee/60">
          {album ? 'Cliquez sur la photo à afficher en couverture de cet album.' : 'Choisissez un album pour changer sa photo de couverture. Sans choix, la 1re photo du dossier est utilisée.'}
        </DialogDescription>

        {!album && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {!albums.length && <p className="font-poppins text-sm text-coffee/60">Chargement de la galerie…</p>}
            {albums.map((a, i) => {
              const cover = a.cover || a.images[0]?.thumb;
              return (
                <button key={a.id} type="button" data-testid={`cover-album-${i}`} onClick={() => setCurrent(a.id)} className="text-left group" disabled={!a.images.length}>
                  <div className="aspect-[4/5] rounded-lg overflow-hidden bg-coffee/10">
                    {cover && <img src={small(cover)} alt={a.name} loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />}
                  </div>
                  <p className="font-cormorant text-lg text-coffee mt-2">{a.name}</p>
                  <p className="font-poppins text-xs text-coffee/50">
                    {a.images.length ? (a.cover_id ? 'Couverture choisie' : 'Couverture automatique') : 'Aucune photo'}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {album && (
          <>
            <Button data-testid="cover-back-btn" variant="outline" size="sm" className="self-start" onClick={() => setCurrent(null)}>
              <ArrowLeft className="w-4 h-4 mr-2" />Tous les albums
            </Button>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
              {album.images.map((img, i) => {
                const active = (album.cover_id || album.images[0]?.id) === img.id;
                return (
                  <button key={img.id} type="button" data-testid={`cover-photo-${i}`} onClick={() => choose(album, img)} className={`relative aspect-square rounded-md overflow-hidden ring-2 transition-shadow ${active ? 'ring-gold' : 'ring-transparent hover:ring-gold/40'}`}>
                    <img src={small(img.thumb)} alt={img.name} loading="lazy" className="w-full h-full object-cover" />
                    {active && <span className="absolute top-1 right-1 bg-gold text-white rounded-full p-1"><Check className="w-3 h-3" /></span>}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
