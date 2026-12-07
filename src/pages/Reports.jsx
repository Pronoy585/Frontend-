import { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { download, parseError } from '../api/client';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, DateRangeFilter, Skeleton, ErrorState, EmptyState, Badge } from '../components/ui/Display';
import { cx, num } from '../utils/format';

const TYPES = [
  ['sales-daily', 'Daily sales', true], ['sales-weekly', 'Weekly sales', true], ['sales-monthly', 'Monthly sales', true], ['sales-yearly', 'Yearly sales', true],
  ['profit-loss', 'Profit & loss', true], ['purchases', 'Purchases', true], ['expenses', 'Expenses', true],
  ['inventory', 'Inventory valuation', false], ['expiry', 'Expiry', false], ['customers', 'Customers', false], ['suppliers', 'Suppliers', false],
];

export default function Reports() {
  const { can } = useAuth();
  const { money, date } = useSettings();
  const toast = useToast();
  const [type, setType] = useState('sales-daily');
  const [f, setF] = useState({ range: 'month', from: '', to: '' });
  const ranged = TYPES.find((t) => t[0] === type)[2];
  const params = ranged && f.range !== 'default' ? (f.range === 'custom' ? { range: 'custom', from: f.from, to: f.to } : { range: f.range }) : {};
  const ready = !ranged || f.range !== 'custom' || (f.from && f.to);
  const { data, loading, error, reload } = useFetch(`/reports/${type}`, params, { enabled: !!ready });

  const fmt = (col, v) => {
    if (v === null || v === undefined || v === '') return '—';
    if (col.type === 'money') return money(v);
    if (col.type === 'number') return num(v);
    if (col.type === 'date') return date(v);
    return String(v);
  };
  const exportAs = (format) => download(`/reports/${type}`, { ...params, format }, `${type}.${format}`).catch((e) => toast.error(parseError(e).message));
  const canExport = can('reports:export') || can('reports:read');

  return (
    <div className="space-y-5">
      <PageHeader title="Reports" subtitle="Eleven reports built from your real sales, stock and expense records."
        actions={canExport && (<><button className="btn-ghost" onClick={() => exportAs('csv')}><Download className="h-4 w-4" />CSV</button><button className="btn-ghost" onClick={() => exportAs('pdf')}><FileText className="h-4 w-4" />PDF</button></>)} />
      <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {TYPES.map(([v, l]) => <button key={v} onClick={() => setType(v)} aria-pressed={type === v} className={cx('shrink-0 rounded-full px-4 py-2 text-sm font-medium transition', type === v ? 'bg-teal-900 text-white' : 'bg-white text-ink-700 shadow-soft hover:bg-teal-50')}>{l}</button>)}
      </div>
      {ranged && <DateRangeFilter {...f} onChange={(p) => setF((o) => ({ ...o, ...p }))} />}

      <section className="card overflow-hidden">
        {error && !data ? <ErrorState message={error} onRetry={reload} /> : loading && !data ? <div className="space-y-3 p-4">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div> : !data ? null : (
          <>
            <div className="border-b border-ink-100 p-4"><h2 className="font-semibold">{data.title}</h2>{data.subtitle && <p className="text-xs text-ink-500">{data.subtitle}</p>}</div>
            {data.summary && Object.keys(data.summary).length > 0 && (
              <dl className="grid grid-cols-2 gap-3 border-b border-ink-100 bg-canvas p-4 sm:grid-cols-3 lg:grid-cols-5">
                {Object.entries(data.summary).map(([k, v]) => <div key={k}><dt className="text-[11px] uppercase tracking-wide text-ink-400">{k}</dt><dd className="text-lg font-semibold">{typeof v === 'number' && !/orders|count|items/i.test(k) && false ? money(v) : v}</dd></div>)}
              </dl>
            )}
            {!data.rows?.length ? <EmptyState title="No data for this period" /> : (
              <div className="max-h-[60vh] overflow-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="sticky top-0 bg-white"><tr>{data.columns.map((c) => <th key={c.key} className={cx('th', c.type && 'text-right')}>{c.label}</th>)}</tr></thead>
                  <tbody>{data.rows.map((r, i) => (
                    <tr key={i} className={cx('border-t border-ink-100 hover:bg-teal-50/60', r.bold && 'font-semibold')}>
                      {data.columns.map((c) => <td key={c.key} className={cx('td', c.type && 'text-right tabular-nums')}>{c.key === 'status' ? <Badge tone={/expired|out|low/i.test(r[c.key]) ? 'red' : /expiring/i.test(r[c.key]) ? 'yellow' : 'gray'}>{r[c.key]}</Badge> : fmt(c, r[c.key])}</td>)}
                    </tr>))}</tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
