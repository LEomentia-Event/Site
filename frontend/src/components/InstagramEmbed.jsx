import { useState } from 'react';
import { Instagram, Play } from 'lucide-react';

const codeFrom = (url = '') => url.match(/instagram\.com\/(?:[^/]+\/)?(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/)?.[1];

// Click-to-load: no Instagram cookies/requests until the visitor asks for it.
export const InstagramEmbed = ({ url }) => {
  const [loaded, setLoaded] = useState(false);
  const code = codeFrom(url);
  if (!code) return null;

  return (
    <section className="py-16 bg-cream" data-testid="instagram-embed">
      <div className="max-w-xl mx-auto px-4 text-center">
        <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-3 block">Sur Instagram</span>
        <h2 className="font-cormorant text-3xl text-coffee mb-8">La publication qui a inspiré cet article</h2>
        {loaded ? (
          <iframe
            title="Publication Instagram Léomentia Event"
            src={`https://www.instagram.com/p/${code}/embed/captioned/`}
            className="w-full rounded-xl border border-coffee/10 bg-white"
            style={{ height: 760 }}
            loading="lazy"
            allowFullScreen
          />
        ) : (
          <div className="bg-white rounded-xl border border-coffee/10 p-10 flex flex-col items-center gap-5">
            <span className="w-16 h-16 rounded-full bg-gold/15 flex items-center justify-center">
              <Instagram className="w-7 h-7 text-gold" strokeWidth={1.5} />
            </span>
            <p className="font-poppins text-sm text-coffee/60 max-w-xs">
              Le contenu Instagram n'est chargé qu'à votre demande (Instagram peut déposer des cookies).
            </p>
            <button
              type="button"
              data-testid="instagram-embed-load"
              onClick={() => setLoaded(true)}
              className="inline-flex items-center px-6 py-3 rounded-full bg-coffee text-cream font-poppins text-sm hover:bg-coffee/90 transition-colors"
            >
              <Play className="w-4 h-4 mr-2" />Afficher la publication
            </button>
            <a href={`https://www.instagram.com/p/${code}/`} target="_blank" rel="noopener noreferrer" className="font-poppins text-xs text-gold hover:underline" data-testid="instagram-embed-link">
              Ou la voir directement sur Instagram
            </a>
          </div>
        )}
      </div>
    </section>
  );
};

export default InstagramEmbed;
