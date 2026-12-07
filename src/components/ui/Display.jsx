import { useEffect, useState } from 'react';
import { Search, ChevronLeft, ChevronRight, Inbox, X, Loader2, ChevronDown } from 'lucide-react';
import { cx, initials } from '../../utils/format';
import { assetUrl } from '../../api/client';

export const Skeleton = ({ className }) => <div className={cx('skeleton', className)} />;

export function Spinner({ className }) { return <Loader2 className={cx('h-5 w-5 animate-spin text-teal-900', className)} />; }

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold sm:text-2xl">{title}</h1>
        {subtitle && <p className="text-sm text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const TONES = {
  green: 'bg-ok-soft text-green-700', yellow: 'bg-warn-soft text-yellow-700', red: 'bg-bad-soft text-red-700',
  gray: 'bg-ink-100 text-ink-700', teal: 'bg-teal-50 text-teal-800', lime: 'bg-lime-100 text-teal-900', blue: 'bg-blue-100 text-blue-700',
};
export const Badge = ({ tone = 'gray', children, className }) => (
  <span className={cx('inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium', TONES[tone], className)}>{children}</span>
);

const STATUS_MAP = {
  in: ['green', 'In stock'], low: ['yellow', 'Low stock'], out: ['red', 'Out of stock'],
  completed: ['green', 'Completed'], pending: ['yellow', 'Pending'], cancelled: ['red', 'Cancelled'], refunded: ['gray', 'Refunded'],
  paid: ['green', 'Paid'], partial: ['yellow', 'Partial'], unpaid: ['red', 'Unpaid'],
  ordered: ['blue', 'Ordered'], draft: ['gray', 'Draft'], received: ['green', 'Received'],
  valid: ['green', 'Valid'], expiring: ['yellow', 'Expiring soon'], expired: ['red', 'Expired'],
  active: ['green', 'Active'], inactive: ['gray', 'Inactive'],
};
export function StatusBadge({ status }) {
  const [tone, label] = STATUS_MAP[status] || ['gray', status];
  return <Badge tone={tone}>{label}</Badge>;
}

export function EmptyState({ title = 'Nothing here yet', message, action, icon: Icon = Inbox }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-teal-800"><Icon className="h-6 w-6" /></span>
      <p className="font-medium">{title}</p>
      {message && <p className="mt-1 max-w-sm text-sm text-ink-500">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <p className="font-medium text-bad">Could not load data</p>
      <p className="mt-1 text-sm text-ink-500">{message}</p>
      {onRetry && <button className="btn-ghost btn-sm mt-4" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Search…', className }) {
  const [local, setLocal] = useState(value || '');
  useEffect(() => { setLocal(value || ''); }, [value]);
  useEffect(() => {
    if (local === (value || '')) return undefined;
    const t = setTimeout(() => onChange(local.trim()), 350);
    return () => clearTimeout(t);
  }, [local]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={cx('relative', className)}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
      <input value={local} onChange={(e) => setLocal(e.target.value)} placeholder={placeholder} className="input rounded-full pl-10 pr-9" aria-label={placeholder} />
      {local && <button onClick={() => { setLocal(''); onChange(''); }} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-ink-400 hover:text-ink" aria-label="Clear search"><X className="h-4 w-4" /></button>}
    </div>
  );
}

export function Pagination({ page, totalPages, total, pageSize, setPage, setPageSize, shown }) {
  const pages = [];
  const add = (p) => pages.push(p);
  if (totalPages <= 7) for (let i = 1; i <= totalPages; i += 1) add(i);
  else {
    add(1);
    if (page > 3) add('…l');
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i += 1) add(i);
    if (page < totalPages - 2) add('…r');
    add(totalPages);
  }
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-ink-100 px-4 py-3 text-xs text-ink-500 sm:flex-row">
      <div className="flex items-center gap-2">
        <span>Showing</span>
        {setPageSize ? (
          <span className="relative">
            <select value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} className="h-8 appearance-none rounded-lg border border-ink-200 bg-white pl-2.5 pr-7 text-xs" aria-label="Rows per page">
              {[5, 10, 20, 50].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3 w-3 -translate-y-1/2" />
          </span>
        ) : <b>{shown}</b>}
        <span>out of <b>{total}</b></span>
      </div>
      <div className="flex items-center gap-1">
        <button className="flex h-8 w-8 items-center justify-center rounded-lg border border-ink-200 transition hover:bg-teal-50 disabled:opacity-40" disabled={page <= 1} onClick={() => setPage(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
        {pages.map((p) => (typeof p === 'string'
          ? <span key={p} className="px-1">…</span>
          : <button key={p} onClick={() => setPage(p)} aria-current={p === page ? 'page' : undefined} className={cx('h-8 min-w-8 rounded-lg px-2 font-medium transition', p === page ? 'bg-teal-900 text-white' : 'bg-ink-100 text-ink-700 hover:bg-teal-100')}>{p}</button>))}
        <button className="flex h-8 w-8 items-center justify-center rounded-lg border border-ink-200 transition hover:bg-teal-50 disabled:opacity-40" disabled={page >= totalPages} onClick={() => setPage(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={cx('flex gap-1 overflow-x-auto rounded-full bg-white p-1 shadow-soft', className)} role="tablist">
      {tabs.map((t) => (
        <button
          key={t.value} role="tab" aria-selected={value === t.value} onClick={() => onChange(t.value)}
          className={cx('flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition', value === t.value ? 'bg-teal-900 text-white shadow' : 'text-ink-500 hover:bg-teal-50 hover:text-ink')}
        >
          {t.label}
          {t.count !== undefined && <span className={cx('rounded-full px-1.5 text-[11px]', value === t.value ? 'bg-lime text-teal-900' : 'bg-ink-100')}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function StatCard({ icon: Icon, label, value, tone = 'teal', hint, loading, onClick }) {
  const tones = { teal: 'bg-teal-50 text-teal-900', yellow: 'bg-lime-100 text-yellow-700', red: 'bg-bad-soft text-bad', green: 'bg-ok-soft text-ok', blue: 'bg-blue-100 text-blue-700' };
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag onClick={onClick} className={cx('card flex w-full items-center gap-4 p-4 text-left transition', onClick && 'hover:-translate-y-0.5 hover:shadow-lift')}>
      <span className={cx('flex h-12 w-12 shrink-0 items-center justify-center rounded-full', tones[tone])}><Icon className="h-5 w-5" /></span>
      <div className="min-w-0">
        <p className="truncate text-xs text-ink-500">{label}</p>
        {loading ? <Skeleton className="mt-1 h-7 w-24" /> : <p className="truncate text-2xl font-semibold leading-tight">{value}</p>}
        {hint && !loading && <p className="truncate text-xs text-ink-400">{hint}</p>}
      </div>
    </Tag>
  );
}

export function Avatar({ name, src, size = 36, className }) {
  const style = { width: size, height: size, fontSize: size * 0.38 };
  return src
    ? <img src={assetUrl(src)} alt={name} style={style} className={cx('shrink-0 rounded-full object-cover', className)} />
    : <span style={style} className={cx('flex shrink-0 items-center justify-center rounded-full bg-lime font-semibold text-teal-900', className)}>{initials(name)}</span>;
}

export function DetailRow({ label, children }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-ink-100 py-2.5 text-sm last:border-0">
      <span className="text-ink-500">{label}</span>
      <span className="min-w-0 break-words text-right font-medium">{children ?? '—'}</span>
    </div>
  );
}

const RANGES = [['all', 'All time'], ['today', 'Today'], ['week', 'This week'], ['month', 'This month'], ['year', 'This year'], ['custom', 'Custom range']];
export function DateRangeFilter({ range, from, to, onChange, includeCustom = true, includeAll = false }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="relative">
        <select value={range} onChange={(e) => onChange({ range: e.target.value })} className="btn-ghost h-[42px] appearance-none rounded-full pr-9" aria-label="Date range">
          {RANGES.filter(([v]) => (includeCustom || v !== 'custom') && (includeAll || v !== 'all')).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2" />
      </span>
      {range === 'custom' && (
        <>
          <input type="date" value={from || ''} max={to || undefined} onChange={(e) => onChange({ from: e.target.value })} className="input w-auto rounded-full" aria-label="From date" />
          <span className="text-ink-400">–</span>
          <input type="date" value={to || ''} min={from || undefined} onChange={(e) => onChange({ to: e.target.value })} className="input w-auto rounded-full" aria-label="To date" />
        </>
      )}
    </div>
  );
}
