export const TZ_DEFAULT = 'Asia/Dhaka';

export function money(n, symbol = '৳') {
  const v = Number(n || 0);
  return `${v < 0 ? '-' : ''}${symbol}${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const num = (n) => Number(n || 0).toLocaleString('en-US');

export function formatDate(d, fmt = 'DD-MM-YYYY', tz = TZ_DEFAULT) {
  if (!d) return '—';
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return '—';
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(date);
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  if (fmt === 'MM-DD-YYYY') return `${p.month}-${p.day}-${p.year}`;
  if (fmt === 'YYYY-MM-DD') return `${p.year}-${p.month}-${p.day}`;
  return `${p.day}-${p.month}-${p.year}`;
}

export function formatDateTime(d, fmt, tz = TZ_DEFAULT) {
  if (!d) return '—';
  const date = new Date(d);
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(date);
  return `${formatDate(d, fmt, tz)} ${time}`;
}

export function timeAgo(d) {
  const s = Math.max(1, Math.round((Date.now() - new Date(d).getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.round(h / 24);
  return days < 30 ? `${days}d ago` : formatDate(d);
}

/** yyyy-mm-dd for <input type="date"> */
export const toInputDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('') || '?';

export const stockStatus = (m) => (m.stockQuantity === 0 ? 'out' : m.stockQuantity <= m.minStockLevel ? 'low' : 'in');

export const cx = (...a) => a.filter(Boolean).join(' ');

export function newKey() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}

export const debounce = (fn, ms = 300) => {
  let t;
  const d = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
  d.cancel = () => clearTimeout(t);
  return d;
};
