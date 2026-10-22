import { useState } from 'react';
import axios from 'axios';
import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { API, errorText } from '@/lib/adminApi';

export default function AdminLogin({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { data } = await axios.post(`${API}/admin/login`, { email, password });
      onLogin(data.token);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <form
        onSubmit={submit}
        data-testid="admin-login-form"
        className="w-full max-w-sm bg-white rounded-2xl border border-coffee/10 shadow-sm p-8 space-y-5"
      >
        <div className="text-center">
          <div className="w-12 h-12 mx-auto rounded-full bg-gold/15 flex items-center justify-center mb-4">
            <Lock className="w-5 h-5 text-gold" strokeWidth={1.5} />
          </div>
          <h1 className="font-cormorant text-3xl text-coffee">Espace admin</h1>
          <p className="font-poppins text-sm text-coffee/60 mt-1">Journal Léomentia Event</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="admin-email">Email</Label>
          <Input id="admin-email" data-testid="admin-login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="space-y-2">
          <Label htmlFor="admin-password">Mot de passe</Label>
          <Input id="admin-password" data-testid="admin-login-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && <p data-testid="admin-login-error" className="text-sm text-red-600 font-poppins">{error}</p>}
        <Button data-testid="admin-login-submit" type="submit" disabled={loading} className="w-full bg-coffee hover:bg-coffee/90 text-cream">
          {loading ? 'Connexion…' : 'Se connecter'}
        </Button>
      </form>
    </div>
  );
}
