import { useState } from 'react';
import axios from 'axios';
import { Lock, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { API, errorText } from '@/lib/adminApi';

// Connexion en deux étapes : mot de passe, puis code à 6 chiffres reçu par email.
export default function AdminLogin({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challenge, setChallenge] = useState(null); // { id, sentTo } après le mot de passe
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  const askCode = async () => {
    const { data } = await axios.post(`${API}/admin/login`, { email, password });
    if (data.token) {
      onLogin(data.token);
      return;
    }
    setChallenge({ id: data.challenge, sentTo: data.sent_to });
    setCode('');
  };

  const submitPassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');
    try {
      await askCode();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  const submitCode = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');
    try {
      const { data } = await axios.post(`${API}/admin/login/verify`, { challenge: challenge.id, code });
      setPassword('');
      onLogin(data.token);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setLoading(true);
    setError('');
    try {
      await askCode();
      setInfo('Un nouveau code vient de vous être envoyé.');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  };

  const restart = () => {
    setChallenge(null);
    setCode('');
    setPassword('');
    setError('');
    setInfo('');
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <form
        onSubmit={challenge ? submitCode : submitPassword}
        data-testid="admin-login-form"
        className="w-full max-w-sm bg-white rounded-2xl border border-coffee/10 shadow-sm p-8 space-y-5"
      >
        <div className="text-center">
          <div className="w-12 h-12 mx-auto rounded-full bg-gold/15 flex items-center justify-center mb-4">
            {challenge ? (
              <MailCheck className="w-5 h-5 text-gold" strokeWidth={1.5} />
            ) : (
              <Lock className="w-5 h-5 text-gold" strokeWidth={1.5} />
            )}
          </div>
          <h1 className="font-cormorant text-3xl text-coffee">Espace admin</h1>
          <p className="font-poppins text-sm text-coffee/70 mt-1">
            {challenge ? `Code envoyé à ${challenge.sentTo}` : 'Journal Léomentia Event'}
          </p>
        </div>

        {challenge ? (
          <>
            <div className="space-y-2">
              <Label htmlFor="admin-otp">Code de connexion (6 chiffres)</Label>
              <Input
                id="admin-otp"
                data-testid="admin-login-otp"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="text-center text-2xl tracking-[0.4em] font-poppins"
                required
              />
              <p className="font-poppins text-xs text-coffee/60">
                Valable 10 minutes. Pensez à regarder dans les spams si vous ne le voyez pas.
              </p>
            </div>
            {error && <p data-testid="admin-login-error" className="text-sm text-red-600 font-poppins">{error}</p>}
            {info && <p className="text-sm text-green-700 font-poppins">{info}</p>}
            <Button
              data-testid="admin-login-verify"
              type="submit"
              disabled={loading || code.length !== 6}
              className="w-full bg-coffee hover:bg-coffee/90 text-cream"
            >
              {loading ? 'Vérification…' : 'Valider le code'}
            </Button>
            <div className="flex justify-between font-poppins text-xs">
              <button type="button" onClick={resend} disabled={loading} className="text-gold underline underline-offset-4">
                Renvoyer un code
              </button>
              <button type="button" onClick={restart} className="text-coffee/60 underline underline-offset-4">
                Recommencer
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="space-y-2">
              <Label htmlFor="admin-email">Email</Label>
              <Input id="admin-email" data-testid="admin-login-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-password">Mot de passe</Label>
              <Input id="admin-password" data-testid="admin-login-password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {error && <p data-testid="admin-login-error" className="text-sm text-red-600 font-poppins">{error}</p>}
            <Button data-testid="admin-login-submit" type="submit" disabled={loading} className="w-full bg-coffee hover:bg-coffee/90 text-cream">
              {loading ? 'Envoi du code…' : 'Se connecter'}
            </Button>
          </>
        )}
      </form>
    </div>
  );
}
