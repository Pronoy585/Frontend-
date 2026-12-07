import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Eye, Banknote, Receipt } from 'lucide-react';
import useList from '../hooks/useList';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { PageHeader, SearchInput, StatusBadge, StatCard, DateRangeFilter } from '../components/ui/Display';
import DataTable, { RowActions, IconBtn } from '../components/ui/DataTable';
import SaleDetailModal from '../components/SaleDetail';
import { num } from '../utils/format';

export default function Sales({ orders = false }) {
  const { can } = useAuth();
  const { money, dateTime } = useSettings();
  const list = useList(orders ? '/orders' : '/sales', { search: '', status: '', paymentStatus: '', range: '', from: '', to: '' });
  const [open, setOpen] = useState(null);
  const f = list.filters;
  const columns = [
    { key: 'invoiceNumber', header: 'Invoice', primary: true, render: (s) => <div><p className="font-medium">{s.invoiceNumber}</p><p className="text-xs text-ink-500">{dateTime(s.completedAt || s.createdAt)}</p></div> },
    { key: 'customer', header: 'Customer', render: (s) => s.customer?.name || 'Walk-in' },
    { key: 'itemCount', header: 'Items', render: (s) => num(s.itemCount) },
    { key: 'grandTotal', header: 'Total', render: (s) => <b>{money(s.grandTotal)}</b> },
    { key: 'paymentStatus', header: 'Payment', render: (s) => <StatusBadge status={s.paymentStatus} /> },
    { key: 'status', header: 'Status', render: (s) => <StatusBadge status={s.status} /> },
    { key: 'actions', header: '', align: 'right', render: (s) => <RowActions><IconBtn icon={Eye} label="View" onClick={() => setOpen(s._id)} /></RowActions> },
  ];
  const statuses = orders ? [['', 'All statuses'], ['pending', 'Pending'], ['completed', 'Completed'], ['cancelled', 'Cancelled / refunded']] : [['', 'All statuses'], ['completed', 'Completed'], ['pending', 'Pending'], ['refunded', 'Refunded'], ['cancelled', 'Cancelled']];
  return (
    <div className="space-y-5">
      <PageHeader title={orders ? 'Orders' : 'Sales'} subtitle={orders ? 'Held orders waiting for payment or pickup, plus completed ones.' : 'Every invoice, with payment status and refunds.'}
        actions={can('sales:create') && <Link to="/pos" className="btn-primary"><Plus className="h-4 w-4" />New sale</Link>} />
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard icon={Receipt} label={orders ? 'Orders matching filters' : 'Sales matching filters'} value={num(list.meta.total)} loading={list.loading && !list.data.length} />
        <StatCard icon={Banknote} tone="green" label="Total value" value={money(list.meta.totalAmount)} loading={list.loading && !list.data.length} />
      </div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput className="flex-1" value={f.search} onChange={(v) => list.setFilter('search', v)} placeholder="Search invoice number, customer name or phone…" />
        <select className="btn-ghost h-[42px] rounded-full" value={f.status} onChange={(e) => list.setFilter('status', e.target.value)} aria-label="Status">{statuses.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className="btn-ghost h-[42px] rounded-full" value={f.paymentStatus} onChange={(e) => list.setFilter('paymentStatus', e.target.value)} aria-label="Payment status"><option value="">All payments</option><option value="paid">Paid</option><option value="partial">Partial</option><option value="unpaid">Unpaid</option></select>
        <DateRangeFilter range={f.range || 'all'} from={f.from} to={f.to} includeAll onChange={(p) => list.patchFilters({ range: p.range === 'all' ? '' : p.range ?? f.range, ...(p.from !== undefined ? { from: p.from } : {}), ...(p.to !== undefined ? { to: p.to } : {}) })} />
      </div>
      <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload} onRowClick={(s) => setOpen(s._id)}
        pagination={{ page: list.page, totalPages: list.meta.totalPages, total: list.meta.total, pageSize: list.pageSize, setPage: list.setPage, setPageSize: list.setPageSize }} />
      <SaleDetailModal id={open} onClose={() => setOpen(null)} onChanged={list.reload} />
    </div>
  );
}
