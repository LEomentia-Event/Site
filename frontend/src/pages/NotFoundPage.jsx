import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Button } from '@/components/ui/button';

// Page introuvable. Le serveur renvoie un vrai code 404 pour ces adresses
// (voir le .htaccess généré par scripts/static-pages.js).
const NotFoundPage = () => (
  <div data-testid="not-found-page" className="pt-20">
    <Helmet>
      <title>Page introuvable — Léomentia Event</title>
      <meta name="robots" content="noindex" />
    </Helmet>
    <section className="py-24 lg:py-32 bg-cream">
      <div className="max-w-2xl mx-auto px-4 text-center">
        <span className="font-poppins text-gold text-sm uppercase tracking-[0.2em] mb-4 block">Erreur 404</span>
        <h1 className="font-cormorant text-4xl sm:text-5xl text-coffee mb-6">Cette page n&apos;existe pas</h1>
        <p className="font-poppins text-coffee/70 mb-10">
          Le lien est peut-être ancien ou mal recopié. Voici de quoi retrouver votre chemin.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/"><Button className="bg-gold hover:bg-gold-dark text-white font-poppins">Accueil</Button></Link>
          <Link to="/services"><Button variant="outline" className="border-coffee/30 text-coffee font-poppins">Mes formules</Button></Link>
          <Link to="/contact"><Button variant="outline" className="border-coffee/30 text-coffee font-poppins">Me contacter</Button></Link>
        </div>
      </div>
    </section>
  </div>
);

export default NotFoundPage;
