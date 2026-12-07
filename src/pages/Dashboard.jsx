import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  Pill, Boxes, AlertTriangle, PackageX, Receipt, TrendingUp, Users, ShoppingBag, CalendarClock, Banknote, Tag, ArrowUpRight, ArrowDownRight,
} from 'lucide-react';
import useFetch from '../hooks/useFetch';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { PageHeader, StatCard, DateRangeFilter, Skeleton, Tabs, ErrorState, EmptyState } from '../components/ui/Display';
import { num, cx } from '../utils/format';

/* Validated categorical palette (fixed order, never cycled) + brand teal for single-series charts. */
const SERIES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];
const BRAND = '#0a524d';
const INK = '#52514e';
const MUTED = '#898781';
const GRID = '#e1e0d9';
const STOCK_COLORS = { 'In stock': '#008300', 'Low stock': '#eda100', 'Out of stock': '#e34948', 'Expiring soon': '#eb6834', Expired: '#6250d6' };

function ChartCard({ title, subtitle, actions, children, className, table }) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={cx('card p-4 sm:p-5', className)}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="font-semibold">{title}</h2>{subtitle && <p className="text-xs text-ink-500">{subtitle}</p>}</div>
        <div className="flex items-center gap-2">
          {actions}
          {table && <button className="rounded-full bg-ink-100 px-3 py-1 text-xs font-medium text-ink-700 hover:bg-teal-100" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable}>{asTable ? 'Chart' : 'Table'}</button>}
        </div>
      </div>
      {asTable && table ? <div className="max-h-72 overflow-auto">{table}</div> : children}
    </section>
  );
}

function SimpleTable({ head, rows }) {
  return (
    <table className="w-full text-sm">
      <thead><tr>{head.map((h, i) => <th key={h} className={cx('pb-2 text-xs font-medium text-ink-500', i ? 'text-right' : 'text-left')}>{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-ink-100">{r.map((c, j) => <td key={j} className={cx('py-1.5', j ? 'text-right tabular-nums' : '')}>{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

function ChartTooltip({ active, payload, label, fmt }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-ink-200 bg-white px-3 py-2 text-xs shadow-lift">
      {label !== undefined && <p className="mb-1 font-medium text-ink">{label}</p>}
      {payload.map((p) => (
        <p key={p.dataKey || p.name} className="flex items-center gap-2 text-ink-700">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color || p.payload?.fill }} />{p.name}: <b>{fmt ? fmt(p.value, p) : num(p.value)}</b>
        </p>
      ))}
    </div>
  );
}

const axisProps = { tick: { fill: MUTED, fontSize: 11 }, axisLine: false, tickLine: false };

function SalesChart({ rows, money }) {
  if (!rows?.length) return <EmptyState title="No sales in this period" />;
  return (
    <div className="h-64" role="img" aria-label="Sales and profit over time">
      <ResponsiveContainer>
        <AreaChart data={rows} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <defs>
            <linearGradient id="gSales" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={SERIES[0]} stopOpacity={0.22} /><stop offset="100%" stopColor={SERIES[0]} stopOpacity={0} /></linearGradient>
          </defs>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={24} />
          <YAxis {...axisProps} width={56} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : v)} />
          <Tooltip content={<ChartTooltip fmt={(v) => money(v)} />} cursor={{ stroke: GRID }} />
          <Area type="monotone" dataKey="sales" name="Sales" stroke={SERIES[0]} strokeWidth={2} fill="url(#gSales)" dot={false} activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }} />
          <Area type="monotone" dataKey="profit" name="Profit" stroke={SERIES[1]} strokeWidth={2} fill="none" dot={false} activeDot={{ r: 4, stroke: '#fff', strokeWidth: 2 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

const Legend = ({ items }) => (
  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-700">
    {items.map(([c, l]) => <li key={l} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />{l}</li>)}
  </ul>
);

function Change({ value }) {
  if (value === null || value === undefined) return null;
  const up = value >= 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return <span className={cx('inline-flex items-center text-xs font-medium', up ? 'text-green-700' : 'text-bad')}><Icon className="h-3.5 w-3.5" />{Math.abs(value)}%</span>;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { can, user } = useAuth();
  const { money } = useSettings();
  const [f, setF] = useState({ range: 'month', from: '', to: '' });
  const [period, setPeriod] = useState('trend');
  const params = { range: f.range, ...(f.range === 'custom' ? { from: f.from, to: f.to } : {}) };
  const ready = f.range !== 'custom' || (f.from && f.to);
  const { data, loading, error, reload } = useFetch('/dashboard', params, { enabled: !!ready });
  const s = data?.stats || {};
  const c = data?.charts || {};
  const trendRows = c[period] || [];

  return (
    <div className="animate-fade-up">
      <PageHeader title={`${user?.role?.name || "Pharmacy"} Dashboard`} subtitle="Live overview of the modules and information available to your role." actions={<DateRangeFilter {...f} onChange={(p) => setF((o) => ({ ...o, ...p }))} />} />
      {error && !data ? <div className="card"><ErrorState message={error} onRetry={reload} /></div> : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard loading={loading && !data} icon={Pill} label="Total medicines" value={num(s.totalProducts)} hint={`${num(s.totalMedicines)} units on hand`} onClick={() => navigate('/products')} />
            <StatCard loading={loading && !data} icon={Boxes} tone="green" label="In stock" value={num(s.inStock)} onClick={() => navigate('/products?stock=in')} />
            <StatCard loading={loading && !data} icon={AlertTriangle} tone="yellow" label="Low stock" value={num(s.lowStock)} onClick={() => navigate('/products?stock=low')} />
            <StatCard loading={loading && !data} icon={PackageX} tone="red" label="Out of stock" value={num(s.outOfStock)} onClick={() => navigate('/products?stock=out')} />
            <StatCard loading={loading && !data} icon={Banknote} label="Sales amount" value={money(s.salesAmount)} hint={`${num(s.totalSales)} sales in period`} />
            <StatCard loading={loading && !data} icon={TrendingUp} tone="green" label="Gross profit" value={money(s.grossProfit)} hint="Revenue minus cost of goods" />
            <StatCard loading={loading && !data} icon={Receipt} tone="blue" label="Today's sales" value={money(s.todaySales)} hint={`${num(s.todayOrders)} orders today`} />
            <StatCard loading={loading && !data} icon={CalendarClock} tone="red" label="Expiring / expired" value={`${num(s.expiringMedicines)} / ${num(s.expiredMedicines)}`} hint="Batches with stock" onClick={() => navigate('/inventory?tab=alerts')} />
          </div>

          {data?.categories?.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Medicine categories</h2>{can('categories:read') && <button className="text-xs font-medium text-teal-800 hover:underline" onClick={() => navigate('/products')}>View all</button>}</div>
              <div className="flex gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-3 sm:overflow-visible xl:grid-cols-5">
                {data.categories.slice(0, 5).map((cat, i) => (
                  <button key={cat._id} onClick={() => navigate(`/products?category=${cat._id}`)} className={cx('min-w-[200px] rounded-2xl p-4 text-left shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift sm:min-w-0', i === 0 ? 'bg-teal-900 text-white' : 'bg-white')}>
                    <div className="flex items-center justify-between">
                      <span className={cx('flex h-10 w-10 items-center justify-center rounded-full', i === 0 ? 'bg-lime text-teal-900' : 'bg-teal-50 text-teal-900')}><Tag className="h-[18px] w-[18px]" /></span>
                      <Change value={cat.change} />
                    </div>
                    <p className="mt-3 truncate font-medium">{cat.name}</p>
                    <p className={cx('text-xs', i === 0 ? 'text-teal-100/70' : 'text-ink-500')}>{num(cat.products)} products · {num(cat.units)} units</p>
                    <p className="mt-1 text-sm font-semibold">{money(cat.stockValue)}</p>
                  </button>
                ))}
              </div>
            </section>
          )}

          <div className="grid gap-5 xl:grid-cols-3">
            <ChartCard
              className="xl:col-span-2" title="Sales & profit" subtitle={period === 'trend' ? 'For the selected period' : `By ${period === 'weekly' ? 'day (this week)' : period === 'monthly' ? 'day (this month)' : 'month (this year)'}`}
              actions={<Tabs value={period} onChange={setPeriod} tabs={[{ value: 'trend', label: 'Period' }, { value: 'weekly', label: 'Week' }, { value: 'monthly', label: 'Month' }, { value: 'yearly', label: 'Year' }]} className="!p-0.5 [&_button]:!px-3 [&_button]:!py-1 [&_button]:!text-xs" />}
              table={<SimpleTable head={['Date', 'Sales', 'Orders', 'Profit']} rows={trendRows.map((r) => [r.label, money(r.sales), num(r.orders), money(r.profit)])} />}
            >
              {loading && !data ? <Skeleton className="h-64 w-full" /> : <><SalesChart rows={trendRows} money={money} /><div className="mt-2"><Legend items={[[SERIES[0], 'Sales'], [SERIES[1], 'Profit']]} /></div></>}
            </ChartCard>

            <ChartCard title="Stock overview" subtitle="Medicines & batches by status" table={<SimpleTable head={['Status', 'Count']} rows={(c.stockOverview || []).map((r) => [r.name, num(r.value)])} />}>
              {loading && !data ? <Skeleton className="h-64 w-full" /> : (
                <div className="h-64" role="img" aria-label="Stock overview">
                  <ResponsiveContainer>
                    <BarChart data={c.stockOverview || []} layout="vertical" margin={{ left: 8, right: 16 }}>
                      <CartesianGrid stroke={GRID} horizontal={false} />
                      <XAxis type="number" {...axisProps} allowDecimals={false} />
                      <YAxis type="category" dataKey="name" {...axisProps} width={92} tick={{ fill: INK, fontSize: 11 }} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: '#edf1f0' }} />
                      <Bar dataKey="value" name="Count" radius={[0, 4, 4, 0]} barSize={14}>
                        {(c.stockOverview || []).map((r) => <Cell key={r.name} fill={STOCK_COLORS[r.name]} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </ChartCard>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <ChartCard title="Category distribution" subtitle="Share of products" table={<SimpleTable head={['Category', 'Products', 'Units']} rows={(c.categoryDistribution || []).map((r) => [r.name, num(r.value), num(r.units)])} />}>
              {loading && !data ? <Skeleton className="h-64 w-full" /> : !(c.categoryDistribution || []).length ? <EmptyState title="No categories yet" /> : (
                <div className="flex flex-col items-center gap-4 sm:flex-row">
                  <div className="h-56 w-56 shrink-0" role="img" aria-label="Category distribution">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={c.categoryDistribution.slice(0, 8)} dataKey="value" nameKey="name" innerRadius={56} outerRadius={92} paddingAngle={2} stroke="#fff" strokeWidth={2}>
                          {c.categoryDistribution.slice(0, 8).map((r, i) => <Cell key={r.name} fill={SERIES[i]} />)}
                        </Pie>
                        <Tooltip content={<ChartTooltip fmt={(v) => `${num(v)} products`} />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="grid w-full flex-1 gap-2 text-sm">
                    {c.categoryDistribution.slice(0, 8).map((r, i) => (
                      <li key={r.name} className="flex items-center justify-between gap-3"><span className="flex min-w-0 items-center gap-2"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: SERIES[i] }} /><span className="truncate">{r.name}</span></span><b className="tabular-nums">{num(r.value)}</b></li>
                    ))}
                  </ul>
                </div>
              )}
            </ChartCard>

            <ChartCard title="Top selling medicines" subtitle="By units sold in period" table={<SimpleTable head={['Medicine', 'Units', 'Revenue']} rows={(c.topSelling || []).map((r) => [r.name, num(r.quantity), money(r.revenue)])} />}>
              {loading && !data ? <Skeleton className="h-64 w-full" /> : !(c.topSelling || []).length ? <EmptyState icon={ShoppingBag} title="No sales in this period" /> : (
                <div className="h-64" role="img" aria-label="Top selling medicines">
                  <ResponsiveContainer>
                    <BarChart data={c.topSelling} layout="vertical" margin={{ left: 8, right: 16 }}>
                      <CartesianGrid stroke={GRID} horizontal={false} />
                      <XAxis type="number" {...axisProps} allowDecimals={false} />
                      <YAxis type="category" dataKey="name" {...axisProps} width={110} tick={{ fill: INK, fontSize: 11 }} tickFormatter={(v) => (v.length > 16 ? `${v.slice(0, 15)}…` : v)} />
                      <Tooltip content={<ChartTooltip fmt={(v, p) => `${num(v)} units · ${money(p.payload.revenue)}`} />} cursor={{ fill: '#edf1f0' }} />
                      <Bar dataKey="quantity" name="Units" fill={BRAND} radius={[0, 4, 4, 0]} barSize={14} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </ChartCard>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard loading={loading && !data} icon={Users} label="Customers" value={num(s.totalCustomers)} onClick={() => navigate('/customers')} />
            <StatCard loading={loading && !data} icon={ShoppingBag} tone="blue" label="Orders" value={num(s.totalOrders)} onClick={() => navigate('/orders')} />
            <StatCard loading={loading && !data} icon={Banknote} tone="green" label="Revenue" value={money(s.totalRevenue)} />
            <StatCard loading={loading && !data} icon={Boxes} label="Units on hand" value={num(s.totalMedicines)} />
          </div>
        </div>
      )}
    </div>
  );
}
