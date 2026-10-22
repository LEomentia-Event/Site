import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { LogOut, Sparkles, Pencil, Trash2, ExternalLink, MapPin, BellRing, Images } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { adminApi, errorText, HOTSPOTS } from '@/lib/adminApi';
import GenerateDialog from '@/components/admin/GenerateDialog';
import PostEditor from '@/components/admin/PostEditor';
import QuestionnaireDialog from '@/components/admin/QuestionnaireDialog';
import AlbumCoversDialog from '@/components/admin/AlbumCoversDialog';

const PostRow = ({ post, onEdit, onDelete }) => (
  <div data-testid={`admin-post-${post.slug}`} className="flex flex-col sm:flex-row sm:items-center gap-4 bg-white rounded-xl border border-coffee/10 p-4">
    <img src={post.image_url?.replace('sz=w2000', 'sz=w400')} alt="" referrerPolicy="no-referrer" className="w-full sm:w-24 h-32 sm:h-16 object-cover rounded-lg" />
    <div className="flex-1 min-w-0">
      <p className="font-cormorant text-xl text-coffee truncate">{post.title}</p>
      <div className="flex flex-wrap items-center gap-2 mt-1">
        <Badge variant="outline" className={post.is_published ? 'border-green-600 text-green-700' : 'border-amber-500 text-amber-700'}>
          {post.is_published ? 'Publié' : 'Brouillon'}
        </Badge>
        <span className="font-poppins text-xs text-coffee/50">{post.category}</span>
        {post.showcase_hotspot && (
          <span className="font-poppins text-xs text-gold inline-flex items-center">
            <MapPin className="w-3 h-3 mr-1" />{HOTSPOTS[post.showcase_hotspot]}
          </span>
        )}
      </div>
    </div>
    <div className="flex gap-2">
      {post.is_published && (
        <Link to={`/blog/${post.slug}`} target="_blank">
          <Button variant="outline" size="icon" data-testid={`admin-view-${post.slug}`}><ExternalLink className="w-4 h-4" /></Button>
        </Link>
      )}
      <Button variant="outline" size="icon" onClick={() => onEdit(post.id)} data-testid={`admin-edit-${post.slug}`}><Pencil className="w-4 h-4" /></Button>
      <Button variant="outline" size="icon" onClick={() => onDelete(post)} data-testid={`admin-delete-${post.slug}`}><Trash2 className="w-4 h-4 text-red-600" /></Button>
    </div>
  </div>
);

export default function AdminDashboard({ onLogout }) {
  const [posts, setPosts] = useState([]);
  const [editing, setEditing] = useState(null);
  const [showGen, setShowGen] = useState(false);
  const [showQ, setShowQ] = useState(false);
  const [showCovers, setShowCovers] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await adminApi.get('/posts');
      setPosts(data);
    } catch (e) {
      toast.error(errorText(e));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const remove = async (post) => {
    if (!window.confirm(`Supprimer définitivement « ${post.title} » ?`)) return;
    try {
      await adminApi.delete(`/posts/${post.id}`);
      toast.success('Article supprimé');
      load();
    } catch (e) {
      toast.error(errorText(e));
    }
  };

  if (editing) {
    return <PostEditor postId={editing} onClose={() => { setEditing(null); load(); }} />;
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10" data-testid="admin-dashboard">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-10">
        <div>
          <p className="font-poppins text-gold text-xs uppercase tracking-[0.2em]">Espace admin</p>
          <h1 className="font-cormorant text-4xl text-coffee">Journal — articles</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button data-testid="admin-new-ai-btn" onClick={() => setShowGen(true)} className="bg-gold hover:bg-gold/90 text-white">
            <Sparkles className="w-4 h-4 mr-2" />Nouvel article IA
          </Button>
          <Button data-testid="admin-covers-btn" variant="outline" onClick={() => setShowCovers(true)}><Images className="w-4 h-4 mr-2" />Couvertures galerie</Button>
          <Button data-testid="admin-questionnaire-btn" variant="outline" onClick={() => setShowQ(true)}><BellRing className="w-4 h-4 mr-2" />Relance questionnaire</Button>
          <Button data-testid="admin-logout-btn" variant="outline" onClick={onLogout}><LogOut className="w-4 h-4 mr-2" />Déconnexion</Button>
        </div>
      </div>
      <div className="space-y-3">
        {posts.map((p) => <PostRow key={p.id} post={p} onEdit={setEditing} onDelete={remove} />)}
        {!posts.length && <p className="font-poppins text-coffee/60">Aucun article pour l'instant.</p>}
      </div>
      <AlbumCoversDialog open={showCovers} onOpenChange={setShowCovers} />
      <QuestionnaireDialog open={showQ} onOpenChange={setShowQ} />
      <GenerateDialog open={showGen} onOpenChange={setShowGen} onDone={(id) => { setShowGen(false); setEditing(id); }} />
    </div>
  );
}
