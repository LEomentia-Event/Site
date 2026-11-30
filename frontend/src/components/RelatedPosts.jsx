import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { ArrowRight } from 'lucide-react';

const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

// « À lire aussi » en bas d'un article : 3 articles, ceux de la même catégorie
// d'abord, puis les plus récents (même règle que la version statique).
export const RelatedPosts = ({ slug, category }) => {
  const [posts, setPosts] = useState([]);

  useEffect(() => {
    let active = true;
    axios
      .get(`${API}/blog`)
      .then((res) => {
        if (!active || !Array.isArray(res.data)) return;
        const others = res.data.filter((p) => p.slug !== slug);
        const picked = others
          .map((p, i) => ({ p, score: (category && p.category === category ? 0 : 1) * 1000 + i }))
          .sort((a, b) => a.score - b.score)
          .slice(0, 3)
          .map(({ p }) => p);
        setPosts(picked);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [slug, category]);

  if (!posts.length) return null;

  return (
    <section data-testid="related-posts" className="py-16 lg:py-20 bg-white border-t border-coffee/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="font-cormorant text-3xl sm:text-4xl text-coffee mb-10 text-center">À lire aussi</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {posts.map((p) => (
            <Link key={p.slug} to={`/blog/${p.slug}`} data-testid={`related-${p.slug}`} className="group block">
              <div className="aspect-[4/3] rounded-lg overflow-hidden mb-4 bg-cream">
                {p.image_url && (
                  <img
                    src={p.image_url}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                )}
              </div>
              {p.category && (
                <span className="font-poppins text-gold text-xs uppercase tracking-[0.2em]">{p.category}</span>
              )}
              <h3 className="font-cormorant text-xl text-coffee mt-1 mb-2 group-hover:text-gold transition-colors">
                {p.title}
              </h3>
              <span className="inline-flex items-center font-poppins text-sm text-coffee/70">
                Lire l&apos;article
                <ArrowRight className="w-4 h-4 ml-1 group-hover:translate-x-1 transition-transform" strokeWidth={1.5} />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
};

export default RelatedPosts;
