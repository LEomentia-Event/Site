import { useState } from 'react';
import { MapPin } from 'lucide-react';
import { ADDRESS } from '@/lib/schema';

// Address-only query: a name+address query snaps to the Google Business Profile pin, which is misplaced.
const QUERY = encodeURIComponent(`${ADDRESS.full}, France`);
export const MAPS_LINK = `https://www.google.com/maps/search/?api=1&query=${QUERY}`;

// Click-to-load Google Maps (no Google cookies before the visitor asks for the map).
export const MapEmbed = ({ testId = 'map-embed', className = 'h-64', dark = false }) => {
  const [loaded, setLoaded] = useState(false);
  return (
    <div data-testid={testId} className={`relative w-full overflow-hidden rounded-lg ${className} ${dark ? 'bg-cream/5 border border-cream/10' : 'bg-cream border border-coffee/10'}`}>
      {loaded ? (
        <iframe
          title={`Carte : ${ADDRESS.full}`}
          src={`https://maps.google.com/maps?q=${QUERY}&z=13&output=embed`}
          className="absolute inset-0 w-full h-full"
          style={{ border: 0 }}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          data-testid={`${testId}-load`}
          onClick={() => setLoaded(true)}
          className={`absolute inset-0 flex flex-col items-center justify-center gap-2 font-poppins text-sm transition-colors ${dark ? 'text-cream/70 hover:text-peach' : 'text-coffee/70 hover:text-gold'}`}
        >
          <MapPin className="w-6 h-6" strokeWidth={1.5} />
          <span>Afficher la carte Google Maps</span>
          <span className="text-xs opacity-70">{ADDRESS.full}</span>
        </button>
      )}
    </div>
  );
};

export default MapEmbed;
