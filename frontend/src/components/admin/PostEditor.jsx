import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ArrowLeft, Save, Image as ImageIcon, Images, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { adminApi, errorText, HOTSPOTS } from '@/lib/adminApi';
import DrivePhotoPicker from '@/components/admin/DrivePhotoPicker';
import FaqEditor from '@/components/admin/FaqEditor';

const Field = ({ label, hint, children }) => (
  <div className="space-y-2">
    <div className="flex items-baseline justify-between">
      <Label>{label}</Label>
      {hint && <span className="font-poppins text-xs text-coffee/50">{hint}</span>}
    </div>
    {children}
  </div>
);

const Card = ({ title, children }) => (
  <div className="bg-white rounded-xl border border-coffee/10 p-6 space-y-5">
    <h2 className="font-cormorant text-2xl text-coffee">{title}</h2>
    {children}
  </div>
);

export default function PostEditor({ postId, onClose }) {
  const [post, setPost] = useState(null);
  const [hotspot, setHotspot] = useState('none');
  const [picker, setPicker] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi.get(`/posts/${postId}`).then(({ data }) => {
      setPost({ ...data, faq: data.faq || [], gallery_images: data.gallery_images || [] });
      setHotspot(data.showcase_hotspot || 'none');
    }).catch((e) => toast.error(errorText(e)));
  }, [postId]);

  if (!post) return <p className="p-10 font-poppins text-coffee/60">Chargement…</p>;

  const set = (k) => (e) => setPost((p) => ({ ...p, [k]: e?.target ? e.target.value : e }));

  const save = async () => {
    setSaving(true);
    try {
      const fields = ['title', 'slug', 'excerpt', 'meta_description', 'content', 'category', 'image_url', 'gallery_images', 'faq', 'instagram_url', 'is_published'];
      const body = Object.fromEntries(fields.map((k) => [k, post[k] ?? null]));
      body.faq = post.faq.filter((f) => f.question && f.answer);
      const { data } = await adminApi.put(`/posts/${postId}`, body);
      await adminApi.put(`/posts/${postId}/hotspot`, { hotspot: hotspot === 'none' ? null : hotspot });
      setPost((p) => ({ ...p, slug: data.slug }));
      toast.success(data.is_published ? 'Article enregistré et publié' : 'Brouillon enregistré');
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6" data-testid="post-editor">
      <div className="flex flex-wrap items-center justify-between gap-4 sticky top-0 z-20 bg-cream/95 backdrop-blur py-3">
        <Button variant="outline" onClick={onClose} data-testid="editor-back-btn"><ArrowLeft className="w-4 h-4 mr-2" />Retour</Button>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 font-poppins text-sm text-coffee">
            <Switch data-testid="editor-publish-switch" checked={!!post.is_published} onCheckedChange={set('is_published')} />
            {post.is_published ? 'Publié' : 'Brouillon'}
          </label>
          <Button data-testid="editor-save-btn" onClick={save} disabled={saving} className="bg-coffee text-cream hover:bg-coffee/90">
            <Save className="w-4 h-4 mr-2" />{saving ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </div>
      </div>

      <Card title="Référencement">
        <Field label="Titre (H1)" hint={`${post.title.length}/65`}>
          <Input data-testid="editor-title" value={post.title} onChange={set('title')} />
        </Field>
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label="Adresse (slug)"><Input data-testid="editor-slug" value={post.slug} onChange={set('slug')} /></Field>
          <Field label="Catégorie"><Input data-testid="editor-category" value={post.category} onChange={set('category')} /></Field>
        </div>
        <Field label="Meta description (Google)" hint={`${(post.meta_description || '').length}/160`}>
          <Textarea data-testid="editor-meta" rows={2} value={post.meta_description || ''} onChange={set('meta_description')} />
        </Field>
        <Field label="Résumé (liste du blog)">
          <Textarea data-testid="editor-excerpt" rows={2} value={post.excerpt} onChange={set('excerpt')} />
        </Field>
        {post.focus_keyword && <p className="font-poppins text-xs text-coffee/60">Mot-clé principal : <strong>{post.focus_keyword}</strong></p>}
      </Card>

      <Card title="Images & liens">
        <div className="flex flex-wrap items-center gap-4">
          <img src={post.image_url?.replace('sz=w2000', 'sz=w400')} alt="" referrerPolicy="no-referrer" className="w-40 h-24 object-cover rounded-lg" data-testid="editor-cover-preview" />
          <Button variant="outline" data-testid="editor-pick-cover" onClick={() => setPicker('cover')}><ImageIcon className="w-4 h-4 mr-2" />Changer la photo principale</Button>
          <Button variant="outline" data-testid="editor-pick-gallery" onClick={() => setPicker('gallery')}><Images className="w-4 h-4 mr-2" />Galerie de l'article ({post.gallery_images.length})</Button>
        </div>
        {post.gallery_images.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {post.gallery_images.map((g) => (
              <div key={g} className="relative">
                <img src={g.replace('sz=w2000', 'sz=w400')} alt="" referrerPolicy="no-referrer" className="w-16 h-16 object-cover rounded" />
                <button type="button" data-testid={`editor-gallery-remove-${post.gallery_images.indexOf(g)}`} onClick={() => set('gallery_images')(post.gallery_images.filter((x) => x !== g))} className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-coffee text-cream flex items-center justify-center"><X className="w-3 h-3" /></button>
              </div>
            ))}
          </div>
        )}
        <div className="grid sm:grid-cols-2 gap-5">
          <Field label="Lien Instagram intégré"><Input data-testid="editor-instagram" value={post.instagram_url || ''} onChange={set('instagram_url')} /></Field>
          <Field label="Point de l'image interactive">
            <Select value={hotspot} onValueChange={setHotspot}>
              <SelectTrigger data-testid="editor-hotspot"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Aucun</SelectItem>
                {Object.entries(HOTSPOTS).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
        </div>
      </Card>

      <Card title="Contenu">
        <Tabs defaultValue="preview">
          <TabsList>
            <TabsTrigger value="preview" data-testid="editor-tab-preview">Aperçu</TabsTrigger>
            <TabsTrigger value="html" data-testid="editor-tab-html">Modifier (HTML)</TabsTrigger>
          </TabsList>
          <TabsContent value="preview">
            <div className="prose prose-lg max-w-none font-poppins text-coffee/80 prose-headings:font-cormorant prose-headings:text-coffee prose-h2:text-3xl prose-h2:font-medium prose-h3:text-2xl prose-a:text-gold blog-content" dangerouslySetInnerHTML={{ __html: post.content }} />
          </TabsContent>
          <TabsContent value="html">
            <Textarea data-testid="editor-content" rows={24} className="font-mono text-xs" value={post.content} onChange={set('content')} />
          </TabsContent>
        </Tabs>
      </Card>

      <Card title="FAQ (affichée en bas de l'article + données structurées Google)">
        <FaqEditor faq={post.faq} onChange={set('faq')} />
      </Card>

      <DrivePhotoPicker
        open={!!picker}
        onOpenChange={(v) => !v && setPicker(null)}
        multiple={picker === 'gallery'}
        selected={picker === 'gallery' ? post.gallery_images : []}
        onConfirm={(urls) => {
          if (picker === 'cover') set('image_url')(urls[0]);
          else set('gallery_images')(urls);
          setPicker(null);
        }}
      />
    </div>
  );
}
