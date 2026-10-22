import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { TOKEN_KEY } from '@/lib/adminApi';
import AdminLogin from '@/components/admin/AdminLogin';
import AdminDashboard from '@/components/admin/AdminDashboard';

export default function AdminPage() {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));

  useEffect(() => {
    const onLogout = () => setToken(null);
    window.addEventListener('leo-admin-logout', onLogout);
    return () => window.removeEventListener('leo-admin-logout', onLogout);
  }, []);

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
  };

  return (
    <div data-testid="admin-page" className="min-h-screen bg-cream">
      <Helmet>
        <title>Espace admin — Léomentia Event</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      {token ? (
        <AdminDashboard onLogout={logout} />
      ) : (
        <AdminLogin
          onLogin={(t) => {
            localStorage.setItem(TOKEN_KEY, t);
            setToken(t);
          }}
        />
      )}
    </div>
  );
}
