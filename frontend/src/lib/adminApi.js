import axios from 'axios';

export const TOKEN_KEY = 'leo_admin_token';
export const API = `${process.env.REACT_APP_BACKEND_URL}/api`;

export const adminApi = axios.create({ baseURL: `${API}/admin` });

adminApi.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

adminApi.interceptors.response.use(
  (r) => r,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event('leo-admin-logout'));
    }
    return Promise.reject(err);
  }
);

export const errorText = (e) => {
  const d = e?.response?.data?.detail;
  if (!d) return e?.message || 'Une erreur est survenue.';
  if (typeof d === 'string') return d;
  if (Array.isArray(d)) return d.map((x) => x?.msg || JSON.stringify(x)).join(' ');
  return String(d);
};

export const HOTSPOTS = {
  lieu: 'Recherche & négociation du lieu',
  floral: 'Scénographie florale sur-mesure',
  table: 'Art de la table & décoration',
  coordination: 'Coordination des prestataires',
};
