import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import api from '../../api/client';
import { cx } from '../../utils/format';

/** Type-ahead medicine picker. onChange receives the full medicine object (or null). */
export default function MedicineSelect({ value, onChange, error, placeholder = 'Search medicine by name, SKU or barcode…' }) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setBusy(true);
    const t = setTimeout(async () => {
      try { const { data } = await api.get('/medicines', { params: { search: q, limit: 8 } }); setItems(data.data); } catch { setItems([]); } finally { setBusy(false); }
    }, 250);
    return () => clearTimeout(t);
  }, [q, open]);

  useEffect(() => {
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  if (value) {
    return (
      <div className={cx('input flex items-center justify-between gap-2', error && 'input-error')}>
        <span className="truncate">{value.name}{value.strength ? ` ${value.strength}` : ''} <span className="text-xs text-ink-400">· {value.medicineId}</span></span>
        <button type="button" onClick={() => onChange(null)} className="rounded-full p-1 text-ink-400 hover:text-ink" aria-label="Change medicine"><X className="h-4 w-4" /></button>
      </div>
    );
  }
  return (
    <div className="relative" ref={box}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
      <input className={cx('input pl-10', error && 'input-error')} placeholder={placeholder} value={q} onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }} aria-label="Search medicine" autoComplete="off" />
      {open && (
        <ul className="absolute z-30 mt-1 max-h-64 w-full overflow-auto rounded-2xl border border-ink-100 bg-white p-1 shadow-lift">
          {busy && !items.length && <li className="px-3 py-2 text-sm text-ink-400">Searching…</li>}
          {!busy && !items.length && <li className="px-3 py-2 text-sm text-ink-400">No medicines found</li>}
          {items.map((m) => (
            <li key={m._id}><button type="button" onClick={() => { onChange(m); setOpen(false); setQ(''); }} className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-teal-50">
              <span className="min-w-0 truncate">{m.name}{m.strength ? ` ${m.strength}` : ''}</span><span className="shrink-0 text-xs text-ink-400">{m.stockQuantity} in stock</span>
            </button></li>
          ))}
        </ul>
      )}
    </div>
  );
}
