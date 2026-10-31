import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

const ScrollToTop = () => {
  const { pathname, hash } = useLocation();

  useLayoutEffect(() => {
    // Links like /contact#formulaire land on that section instead of the top.
    const target = () => (hash ? document.getElementById(hash.slice(1)) : null);
    const go = () => {
      const el = target();
      if (el) el.scrollIntoView({ behavior: 'auto', block: 'start' });
      else window.scrollTo(0, 0);
    };
    go();
    // Re-assert after layout shifts (hero image/animation mount)
    const raf = requestAnimationFrame(go);
    const late = hash ? setTimeout(go, 400) : null;
    return () => {
      cancelAnimationFrame(raf);
      if (late) clearTimeout(late);
    };
  }, [pathname, hash]);

  return null;
};

export default ScrollToTop;
