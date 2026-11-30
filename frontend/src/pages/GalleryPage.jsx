import ContactCta from '@/components/ContactCta';
import { Seo } from '@/components/Seo';
import { useState, useEffect, useRef } from 'react';
import { useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { X, ChevronLeft, ChevronRight, Play, ArrowLeft, ArrowRight, Camera, Video } from 'lucide-react';
import axios from 'axios';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// Petites accroches par univers (par nom d'album Drive, insensible à la casse/accents)
const UNIVERSE_TAGLINES = {
  'champetre': 'Pampa, bois brut et douceur bohème',
  'boheme': 'Liberté, fleurs séchées et lumière dorée',
  'elegant': 'Raffinement, château et grandes tablées',
  'chateau': 'Raffinement, château et grandes tablées',
  'intimiste': 'Petit comité, émotion et proximité',
  'destination': 'Ailleurs, soleil et évasion',
  'douceur': 'Fleurs de saison et lumière tendre',
  'printaniere': 'Fleurs de saison et lumière tendre',
  'romantisme': 'Arches fleuries et élégance délicate',
  'fleuri': 'Arches fleuries et élégance délicate',
};

const norm = (s = '') =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const taglineFor = (name) => {
  const n = norm(name);
  const key = Object.keys(UNIVERSE_TAGLINES).find((k) => n.includes(k));
  return key ? UNIVERSE_TAGLINES[key] : 'Une ambiance pensée sur-mesure';
};

const PHOTO_CREDITS = [
  { keys: ['printaniere', 'douceur'], name: "L'Instant T Photographie", url: 'https://www.linstant-t-photographie.com/' },
  { keys: ['intimiste'], name: 'Clément Lepan Photographie' },
  { keys: ['botanique'], name: 'Maxime Decarsin', url: 'https://maxime-decarsin.com/' },
  { keys: ['romantisme', 'fleuri', 'strawberry', 'matcha', 'noir et blanc'], name: 'Samuel Bocquillon Photographe', url: 'https://www.samuelbocquillon.com/' },
];

const VIDEO_CREDITS = [
  { keys: ['strawberry', 'matcha'], name: 'Nathan Moura', url: 'https://www.nathanmourafilms.com/' },
];

const findCredit = (list, name) => {
  const n = norm(name || '');
  return list.find((c) => c.keys.some((k) => n.includes(k))) || null;
};
const creditFor = (name) => findCredit(PHOTO_CREDITS, name);
const videoCreditFor = (name) => findCredit(VIDEO_CREDITS, name);

const CreditName = ({ credit, className, testId = 'gallery-photo-credit-link' }) =>
  credit.url ? (
    <a href={credit.url} target="_blank" rel="noopener noreferrer" data-testid={testId} className={className}>
      {credit.name}
    </a>
  ) : (
    credit.name
  );

// Texte alternatif descriptif : le nom de fichier (IMG_1234…) ne dit rien au
// lecteur d'écran ni à Google. On le garde seulement s'il contient de vrais mots.
const isCameraName = (n) =>
  !n ||
  /^(whatsapp image|img-\d|capture d|screenshot|copie de)/i.test(n) ||
  /^(img|dsc|dscf|dji|pxl|photo|image|whatsapp|screenshot|_mg)?[\s_-]*[\d\s_.()-]+(\.\w+)?$/i.test(n.replace(/\.(jpe?g|png|webp|heic|gif)$/i, ''));
const photoAlt = (item, album, index) => {
  const universe = (album?.name || '').trim();
  const base = universe
    ? `${universe} : mariage organisé et décoré par Léomentia Event, wedding planner à Valenciennes`
    : 'Mariage organisé et décoré par Léomentia Event, wedding planner à Valenciennes';
  if (!isCameraName(item?.name)) {
    const label = item.name.replace(/\.(jpe?g|png|webp|heic|gif)$/i, '').replace(/[_-]+/g, ' ').trim();
    return `${label} — ${base}`;
  }
  return typeof index === 'number' ? `${base} (photo ${index + 1})` : base;
};

const GalleryPage = () => {
  const [albums, setAlbums] = useState([]);
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const albumParam = searchParams.get('album');
  const [loading, setLoading] = useState(true);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedImage, setSelectedImage] = useState(null);

  useEffect(() => {
    const mapMongoToAlbum = (data) => {
      const byCat = {};
      data.forEach((it) => {
        (byCat[it.category] = byCat[it.category] || []).push({
          id: it.id,
          thumb: it.image_url,
          full: it.image_url,
          name: it.title,
        });
      });
      return Object.entries(byCat).map(([name, images], i) => ({
        id: `mongo-${i}`,
        name,
        count: images.length,
        images,
      }));
    };

    const fetchData = async () => {
      try {
        const driveRes = await axios.get(`${API}/drive/albums`);
        if (driveRes.data?.configured && driveRes.data.albums?.length) {
          setAlbums(driveRes.data.albums);
        } else {
          const res = await axios.get(`${API}/gallery`);
          setAlbums(mapMongoToAlbum(res.data));
        }
      } catch (e) {
        console.error('Error fetching gallery:', e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const allImages = albums.flatMap((a) => a.images || []);
  const hasUniverses = albums.length > 1;
  // The open album lives in the URL (?album=id) so the browser back button returns to the universes.
  const activeAlbum = albums.length === 1
    ? albums[0]
    : albumParam === 'all'
      ? { id: 'all', name: 'Toutes les photos', count: allImages.length, images: allImages }
      : albums.find((a) => a.id === albumParam) || null;

  const coverOf = (a) => a?.cover || a?.images?.[0]?.thumb || a?.videos?.[0]?.thumb || null;
  const countLabel = (a) => {
    const p = a?.count || (a?.images?.length || 0);
    const v = a?.video_count || (a?.videos?.length || 0);
    const parts = [];
    if (p) parts.push(`${p} ${p > 1 ? 'photos' : 'photo'}`);
    if (v) parts.push(`${v} ${v > 1 ? 'vidéos' : 'vidéo'}`);
    return parts.join(' · ') || '—';
  };

  const currentImages = activeAlbum ? (activeAlbum.images || []) : [];
  const currentVideos = activeAlbum ? (activeAlbum.videos || []) : [];

  const openLightbox = (image, index) => {
    setSelectedImage(image);
    setSelectedIndex(index);
  };
  const closeLightbox = () => setSelectedImage(null);
  const goToPrevious = () => {
    const i = selectedIndex === 0 ? currentImages.length - 1 : selectedIndex - 1;
    setSelectedIndex(i);
    setSelectedImage(currentImages[i]);
  };
  const goToNext = () => {
    const i = selectedIndex === currentImages.length - 1 ? 0 : selectedIndex + 1;
    setSelectedIndex(i);
    setSelectedImage(currentImages[i]);
  };

  const prevAlbumId = useRef(null);

  // Scroll to the album when one opens, back to the universes when it closes (button or browser back).
  useEffect(() => {
    if (loading) return;
    const prev = prevAlbumId.current;
    const cur = activeAlbum?.id || null;
    prevAlbumId.current = cur;
    setSelectedImage(null);
    setSelectedVideo(null);
    const target = cur && cur !== prev && hasUniverses ? 'gallery-album' : !cur && prev ? 'gallery-universes' : null;
    if (target) requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, [activeAlbum?.id, loading, hasUniverses]);

  const openAlbum = (album) => {
    setSearchParams({ album: album.id }, { state: { fromUniverses: true } });
  };

  const closeAlbum = () => {
    if (location.state?.fromUniverses) navigate(-1);
    else setSearchParams({}, { replace: true });
  };

  return (
    <div data-testid="gallery-page" className="pt-20">
      <Seo
        title="Galerie de mariages — Léomentia Event"
        description="Explorez mon univers de mariage : champêtre, élégant, intimiste, destination. Une sélection de réalisations élégantes signées Léomentia Event."
        path="/galerie"
      />

      {/* Hero */}
      <section className="py-24 lg:py-32 bg-cream">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-4 block">
            Portfolio
          </span>
          <h1 className="font-cormorant text-4xl sm:text-5xl lg:text-6xl text-coffee mb-6">
            Explorez mon univers de mariage
          </h1>
          <p className="font-poppins text-lg text-coffee/70 max-w-2xl mx-auto">
            Chaque mariage raconte une ambiance. Choisissez l'univers qui vous
            ressemble et laissez-vous inspirer.
          </p>
        </div>
      </section>

      {/* Universe cards OR album grid */}
      {loading ? (
        <section className="py-24 bg-white text-center">
          <p className="font-poppins text-coffee/60">Chargement...</p>
        </section>
      ) : !activeAlbum && hasUniverses ? (
        <section id="gallery-universes" className="py-16 lg:py-24 bg-white scroll-mt-20" data-testid="universe-grid">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-3 block">
                Mes univers
              </span>
              <h2 className="font-cormorant text-3xl sm:text-4xl text-coffee">
                Dans quel décor vous imaginez-vous ?
              </h2>
              <div className="section-divider mt-6" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {albums.map((album) => (
                <button
                  key={album.id}
                  data-testid={`universe-card-${norm(album.name).split(' ').join('-')}`}
                  onClick={() => openAlbum(album)}
                  className="group relative text-left rounded-xl overflow-hidden aspect-[4/5] focus:outline-none bg-coffee"
                >
                  {coverOf(album) && (
                    <img
                      src={coverOf(album)}
                      alt={`Univers « ${album.name.trim()} » : mariage signé Léomentia Event`}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-coffee/90 via-coffee/30 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-6">
                    <p className="font-poppins text-xs text-peach uppercase tracking-[0.2em] mb-1">
                      {countLabel(album)}
                    </p>
                    <h3 className="font-cormorant text-2xl lg:text-3xl text-cream leading-tight">
                      {album.name}
                    </h3>
                    <p className="font-poppins text-sm text-cream/70 mt-1">
                      {taglineFor(album.name)}
                    </p>
                    <span className="inline-flex items-center mt-4 font-poppins text-sm text-peach opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-300">
                      Découvrir <ArrowRight className="w-4 h-4 ml-2" strokeWidth={1.5} />
                    </span>
                  </div>
                </button>
              ))}

              {/* Toutes les photos */}
              <button
                data-testid="universe-card-toutes"
                onClick={() =>
                  openAlbum({ id: 'all', name: 'Toutes les photos', count: allImages.length, images: allImages })
                }
                className="group relative text-left rounded-xl overflow-hidden aspect-[4/5] bg-coffee focus:outline-none flex items-center justify-center"
              >
                <div className="text-center px-6">
                  <h3 className="font-cormorant text-2xl lg:text-3xl text-cream">
                    Toutes les photos
                  </h3>
                  <p className="font-poppins text-sm text-cream/60 mt-2">
                    {allImages.length} clichés
                  </p>
                  <span className="inline-flex items-center mt-4 font-poppins text-sm text-peach">
                    Tout voir <ArrowRight className="w-4 h-4 ml-2" strokeWidth={1.5} />
                  </span>
                </div>
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section id="gallery-album" className="pt-10 pb-16 lg:pt-12 lg:pb-24 bg-white scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {hasUniverses && (
              <button
                data-testid="back-to-universes"
                onClick={closeAlbum}
                className="inline-flex items-center font-poppins text-sm text-coffee/70 hover:text-gold transition-colors mb-8"
              >
                <ArrowLeft className="w-4 h-4 mr-2" strokeWidth={1.5} />
                Retour aux univers
              </button>
            )}

            <div className="flex items-end justify-between mb-10">
              <div>
                <h2 data-testid="gallery-album-title" className="font-cormorant text-3xl sm:text-4xl text-coffee">
                  {activeAlbum?.name || 'Galerie'}
                </h2>
                {creditFor(activeAlbum?.name) && (
                  <p
                    data-testid="gallery-photo-credit"
                    className="font-poppins text-xs text-coffee/45 italic mt-1"
                  >
                    <Camera className="inline w-3 h-3 mr-1 -mt-0.5" strokeWidth={1.5} />
                    Crédit photo · <CreditName credit={creditFor(activeAlbum?.name)} className="underline decoration-coffee/30 underline-offset-2 hover:text-gold hover:decoration-gold transition-colors" />
                  </p>
                )}
                {videoCreditFor(activeAlbum?.name) && (activeAlbum?.videos || []).length > 0 && (
                  <p data-testid="gallery-video-credit" className="font-poppins text-xs text-coffee/45 italic mt-1">
                    <Video className="inline w-3 h-3 mr-1 -mt-0.5" strokeWidth={1.5} />
                    Crédit vidéo · <CreditName credit={videoCreditFor(activeAlbum?.name)} testId="gallery-video-credit-link" className="underline decoration-coffee/30 underline-offset-2 hover:text-gold hover:decoration-gold transition-colors" />
                  </p>
                )}
              </div>
              <span data-testid="gallery-photo-count" className="font-poppins text-sm text-coffee/60 whitespace-nowrap">
                {countLabel(activeAlbum)}
              </span>
            </div>

            {currentImages.length > 0 && (
              <div className="columns-1 sm:columns-2 lg:columns-3 gap-6 [column-fill:_balance]">
                {currentImages.map((item, index) => (
                  <div
                    key={item.id}
                    data-testid={`gallery-item-${index}`}
                    className="mb-6 break-inside-avoid relative rounded-lg overflow-hidden cursor-pointer group"
                    onClick={() => openLightbox(item, index)}
                  >
                    <img
                      src={item.thumb}
                      alt={photoAlt(item, activeAlbum, index)}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-auto object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-coffee/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  </div>
                ))}
              </div>
            )}

            {currentVideos.length > 0 && (
              <div className="mt-14" data-testid="album-videos">
                <div className="flex items-center mb-6">
                  <span className="font-poppins text-xs text-gold uppercase tracking-[0.2em]">
                    Vidéos
                  </span>
                  <span className="ml-4 h-px flex-1 bg-coffee/10" />
                  {videoCreditFor(activeAlbum?.name) && (
                    <span className="ml-4 font-poppins text-xs text-coffee/45 italic">
                      Crédit vidéo · <CreditName credit={videoCreditFor(activeAlbum?.name)} testId="album-videos-credit-link" className="underline decoration-coffee/30 underline-offset-2 hover:text-gold hover:decoration-gold transition-colors" />
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {currentVideos.map((video, index) => (
                    <div
                      key={video.id}
                      data-testid={`album-video-${index}`}
                      onClick={() => setSelectedVideo(video)}
                      className="relative aspect-video rounded-lg overflow-hidden cursor-pointer group bg-coffee"
                    >
                      <img
                        src={video.thumb}
                        alt={video.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-coffee/30 group-hover:bg-coffee/10 transition-colors duration-300 flex items-center justify-center">
                        <div className="w-16 h-16 rounded-full bg-white/90 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                          <Play className="w-6 h-6 text-coffee ml-1" fill="currentColor" strokeWidth={0} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {currentImages.length === 0 && currentVideos.length === 0 && (
              <p className="text-center py-20 font-poppins text-coffee/60">
                Aucun média pour le moment
              </p>
            )}
          </div>
        </section>
      )}

      {/* Lightbox */}
      <Dialog open={!!selectedImage} onOpenChange={closeLightbox}>
        <DialogContent className="max-w-5xl bg-coffee/95 border-none p-0">
          <DialogTitle className="sr-only">Photo — {activeAlbum?.name}</DialogTitle>
          <DialogDescription className="sr-only">
            Photo de la galerie Léomentia Event en plein écran.
          </DialogDescription>
          <div className="relative">
            <button
              onClick={closeLightbox}
              data-testid="lightbox-close"
              className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
            >
              <X className="w-5 h-5 text-white" strokeWidth={1.5} />
            </button>
            {currentImages.length > 1 && (
              <>
                <button
                  onClick={goToPrevious}
                  data-testid="lightbox-prev"
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-10 w-12 h-12 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                >
                  <ChevronLeft className="w-6 h-6 text-white" strokeWidth={1.5} />
                </button>
                <button
                  onClick={goToNext}
                  data-testid="lightbox-next"
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-10 w-12 h-12 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                >
                  <ChevronRight className="w-6 h-6 text-white" strokeWidth={1.5} />
                </button>
              </>
            )}
            {selectedImage && (
              <div className="p-4">
                <img
                  key={selectedImage.id}
                  src={selectedImage.full}
                  alt={photoAlt(selectedImage, activeAlbum)}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-[80vh] object-contain rounded-lg animate-fade-in"
                />
                {creditFor(activeAlbum?.name) && (
                  <p className="text-center font-poppins text-xs text-white/45 italic mt-3">
                    <Camera className="inline w-3 h-3 mr-1 -mt-0.5" strokeWidth={1.5} />
                    Crédit photo · <CreditName credit={creditFor(activeAlbum?.name)} className="underline decoration-white/30 underline-offset-2 hover:text-white transition-colors" />
                  </p>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Video Lightbox */}
      <Dialog open={!!selectedVideo} onOpenChange={() => setSelectedVideo(null)}>
        <DialogContent className="max-w-4xl bg-coffee/95 border-none p-0">
          <DialogTitle className="sr-only">Vidéo — {selectedVideo?.name}</DialogTitle>
          <DialogDescription className="sr-only">
            Lecture d'une vidéo de la galerie Léomentia Event.
          </DialogDescription>
          <button
            onClick={() => setSelectedVideo(null)}
            data-testid="video-close"
            className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
          >
            <X className="w-5 h-5 text-white" strokeWidth={1.5} />
          </button>
          {selectedVideo && (
            <div className="aspect-video w-full">
              <iframe
                data-testid="video-iframe"
                src={selectedVideo.embed}
                title={selectedVideo.name}
                className="w-full h-full rounded-lg"
                allow="autoplay; encrypted-media"
                allowFullScreen
                style={{ border: 'none' }}
              />
            </div>
          )}
          {selectedVideo && videoCreditFor(activeAlbum?.name) && (
            <p className="text-center font-poppins text-xs text-white/45 italic pb-3">
              <Video className="inline w-3 h-3 mr-1 -mt-0.5" strokeWidth={1.5} />
              Crédit vidéo · <CreditName credit={videoCreditFor(activeAlbum?.name)} testId="video-lightbox-credit-link" className="underline decoration-white/30 underline-offset-2 hover:text-white transition-colors" />
            </p>
          )}
        </DialogContent>
      </Dialog>

      {/* CTA */}
      <ContactCta
        light
        testId="cta-contact-gallery"
        title="Envie de créer votre propre histoire ?"
        text="Chaque mariage est unique. Parlons de votre vision, par message ou lors d'un appel découverte offert de 20 minutes."
      />
    </div>
  );
};

export default GalleryPage;
