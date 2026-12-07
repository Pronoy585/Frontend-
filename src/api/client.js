import axios from 'axios';

const TOKEN_KEY = 'pms_token';
export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

const safe = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
  del: (k) => { try { localStorage.removeItem(k); } catch { /* storage unavailable */ } },
};

export const tokenStore = {
  get: () => safe.get(TOKEN_KEY),
  set: (t) => safe.set(TOKEN_KEY, t),
  clear: () => safe.del(TOKEN_KEY),
};

const api = axios.create({ baseURL: `${API_BASE}/api`, withCredentials: true, timeout: 30000 });

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

api.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error.response && error.response.status;
    const url = (error.config && error.config.url) || '';
    if (status === 401 && !url.startsWith('/auth/login') && !url.startsWith('/auth/register') && onUnauthorized) onUnauthorized();
    return Promise.reject(error);
  }
);

/** Turns any axios/network error into { message, fields } suitable for UI. */
export function parseError(error) {
  if (error && error.response) {
    const { data, status } = error.response;
    const fields = {};
    (data && data.errors ? data.errors : []).forEach((e) => { if (e.field) fields[e.field] = e.message; });
    const first = Object.values(fields)[0];
    let message = (data && data.message) || `Request failed (${status})`;
    if (status === 422 && first && message === 'Validation failed') message = first;
    return { message, fields, status };
  }
  if (error && error.code === 'ECONNABORTED') return { message: 'The server took too long to respond. Please try again.', fields: {} };
  if (error && error.request) return { message: 'Cannot reach the server. Check your connection and that the API is running.', fields: {} };
  return { message: (error && error.message) || 'Something went wrong', fields: {} };
}

/** Download helper for CSV/PDF endpoints (needs the auth header, so no plain <a href>). */
export async function download(url, params, fallbackName) {
  const res = await api.get(url, { params, responseType: 'blob' });
  const cd = res.headers['content-disposition'] || '';
  const match = /filename="?([^"]+)"?/.exec(cd);
  const blobUrl = URL.createObjectURL(res.data);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = match ? match[1] : fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
}

/** Opens a PDF (invoice) in a new tab using the authenticated request. */
export async function openPdf(url) {
  const res = await api.get(url, { responseType: 'blob' });
  const blobUrl = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
  window.open(blobUrl, '_blank', 'noopener');
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
}

export const assetUrl = (path) => (!path ? '' : /^https?:/.test(path) ? path : `${API_BASE}${path}`);

export default api;
