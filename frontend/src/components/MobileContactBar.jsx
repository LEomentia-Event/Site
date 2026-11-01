import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';

// Mobile-only sticky contact bar, visible on every public page.
export const MobileContactBar = () => (
  <>
    <div aria-hidden="true" className="h-16 sm:hidden" />
    <div
      data-testid="mobile-contact-bar"
      className="sm:hidden fixed bottom-0 inset-x-0 z-50 bg-cream/95 backdrop-blur-md border-t border-gold/30 px-4 pt-2"
      style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }}
    >
      <Link
        to="/contact#formulaire"
        data-testid="mobile-contact-bar-btn"
        className="flex items-center justify-center gap-2 w-full rounded-md bg-gold text-white font-poppins tracking-wide py-3 active:scale-[0.98] transition-transform"
      >
        <Mail className="w-4 h-4" strokeWidth={1.5} />
        Me contacter
      </Link>
    </div>
  </>
);

export default MobileContactBar;
