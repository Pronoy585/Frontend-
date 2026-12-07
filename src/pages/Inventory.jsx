import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, ArrowDownToLine, ArrowUpFromLine, SlidersHorizontal, Truck, RefreshCw, AlertTriangle, PackageX, CalendarClock, Ban } from 'lucide-react';
import api, { parseError } from '../api/client';
import useList from '../hooks/useList';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, Tabs, SearchInput, Badge, StatusBadge, StatCard, EmptyState } from '../components/ui/Display';
import DataTable, { RowActions, IconBtn } from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { Field, Input, Select, Textarea, SubmitButton, applyServerErrors } from '../components/ui/Form';
import MedicineSelect from '../components/ui/MedicineSelect';
import { num, toInputDate, formatDateTime } from '../utils/format';

const TYPE_LABEL = {
  opening: 'Opening stock', purchase: 'Purchase', stock_in: 'Stock in', stock_out: 'Stock out', sale: 'Sale', sale_return: 'Sale return',
  adjustment: 'Adjustment', transfer_out: 'Transfer out', transfer_in: 'Transfer in', expired_disposal: 'Expired disposal', damaged: 'Damaged',
};

const stockInSchema = z.object({
  batchNumber: z.string().trim().min(1, 'Batch number is required'), quantity: z.coerce.number().int('Whole number').min(1, 'At least 1'),
  purchasePrice: z.coerce.number().min(0).optional(), manufacturingDate: z.string().optional(), expiryDate: z.string().min(1, 'Expiry date is required'),
  location: z.string().optional(), reason: z.string().optional(),
});

function StockInModal({ open, onClose, onDone, locations }) {
  const toast = useToast();
  const [med, setMed] = useState(null);
  const [medErr, setMedErr] = useState('');
  const form = useForm({ resolver: zodResolver(stockInSchema) });
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = form;
  useEffect(() => { if (open) { setMed(null); setMedErr(''); reset({ batchNumber: '', quantity: '', purchasePrice: '', manufacturingDate: '', expiryDate: '', location: '', reason: '' }); } }, [open, reset]);
  const onSubmit = async (v) => {
    if (!med) return setMedErr('Choose a medicine');
    try {
      await api.post('/inventory/stock-in', { ...v, medicineId: med._id, purchasePrice: v.purchasePrice === '' || v.purchasePrice === undefined ? undefined : v.purchasePrice });
      toast.success('Stock added'); onDone(); onClose();
    } catch (e) { const err = parseError(e); applyServerErrors(form, err.fields); if (!Object.keys(err.fields).length) toast.error(err.message); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Stock in" subtitle="Add a new batch (or top up an existing batch number)."
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><SubmitButton form="stockin-form" loading={isSubmitting}>Add stock</SubmitButton></>}>
      <form id="stockin-form" onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Medicine" required error={medErr} className="sm:col-span-2"><MedicineSelect value={med} onChange={(m) => { setMed(m); setMedErr(''); }} error={medErr} /></Field>
        <Field label="Batch number" required error={errors.batchNumber?.message}><Input error={errors.batchNumber} {...register('batchNumber')} /></Field>
        <Field label="Quantity" required error={errors.quantity?.message}><Input type="number" min="1" error={errors.quantity} {...register('quantity')} /></Field>
        <Field label="Unit cost" hint="Defaults to the medicine's purchase price"><Input type="number" step="0.01" min="0" {...register('purchasePrice')} /></Field>
        <Field label="Location"><Input list="locs" placeholder="Main shelf" {...register('location')} /><datalist id="locs">{locations.map((l) => <option key={l} value={l} />)}</datalist></Field>
        <Field label="Manufacturing date"><Input type="date" {...register('manufacturingDate')} /></Field>
        <Field label="Expiry date" required error={errors.expiryDate?.message}><Input type="date" error={errors.expiryDate} {...register('expiryDate')} /></Field>
        <Field label="Note" className="sm:col-span-2"><Textarea rows={2} {...register('reason')} /></Field>
      </form>
    </Modal>
  );
}

const ACTIONS = {
  out: { title: 'Stock out', cta: 'Remove stock', endpoint: '/inventory/stock-out' },
  adjust: { title: 'Adjust stock', cta: 'Set quantity', endpoint: '/inventory/adjust' },
  transfer: { title: 'Transfer batch', cta: 'Transfer', endpoint: '/inventory/transfer' },
};

function BatchActionModal({ action, batch, onClose, onDone, locations }) {
  const toast = useToast();
  const [v, setV] = useState({ quantity: '', newQuantity: '', reason: '', type: 'stock_out', toLocation: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState({});
  useEffect(() => { setV({ quantity: '', newQuantity: batch ? String(batch.quantity) : '', reason: '', type: 'stock_out', toLocation: '' }); setErr({}); }, [batch, action]);
  if (!action || !batch) return null;
  const set = (k) => (e) => setV((o) => ({ ...o, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const body = { batchId: batch._id };
    const errs = {};
    if (action === 'adjust') {
      if (v.newQuantity === '' || Number(v.newQuantity) < 0) errs.newQuantity = 'Enter the counted quantity';
      body.newQuantity = Number(v.newQuantity); body.reason = v.reason;
      if (v.reason.trim().length < 3) errs.reason = 'A reason is required';
    } else if (action === 'out') {
      if (!(Number(v.quantity) >= 1)) errs.quantity = 'Enter a quantity'; else if (Number(v.quantity) > batch.quantity) errs.quantity = `Only ${batch.quantity} in this batch`;
      if (v.reason.trim().length < 3) errs.reason = 'A reason is required';
      Object.assign(body, { quantity: Number(v.quantity), reason: v.reason, type: v.type });
    } else {
      if (!(Number(v.quantity) >= 1)) errs.quantity = 'Enter a quantity'; else if (Number(v.quantity) > batch.quantity) errs.quantity = `Only ${batch.quantity} in this batch`;
      if (!v.toLocation.trim()) errs.toLocation = 'Choose a destination';
      Object.assign(body, { quantity: Number(v.quantity), toLocation: v.toLocation.trim(), reason: v.reason || undefined });
    }
    setErr(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try { await api.post(ACTIONS[action].endpoint, body); toast.success('Inventory updated'); onDone(); onClose(); }
    catch (er) { const p = parseError(er); setErr(p.fields); if (!Object.keys(p.fields).length) toast.error(p.message); } finally { setBusy(false); }
  };

  return (
    <Modal open onClose={onClose} size="sm" title={ACTIONS[action].title} subtitle={`${batch.medicine?.name} · batch ${batch.batchNumber} · ${num(batch.quantity)} units`}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-dark" form="batch-form" disabled={busy}>{ACTIONS[action].cta}</button></>}>
      <form id="batch-form" onSubmit={submit} className="space-y-4" noValidate>
        {action === 'adjust' ? (
          <Field label="Counted quantity" required error={err.newQuantity}><Input type="number" min="0" value={v.newQuantity} onChange={set('newQuantity')} error={err.newQuantity} /></Field>
        ) : (
          <Field label="Quantity" required error={err.quantity}><Input type="number" min="1" value={v.quantity} onChange={set('quantity')} error={err.quantity} /></Field>
        )}
        {action === 'out' && <Field label="Type"><Select value={v.type} onChange={set('type')}><option value="stock_out">Stock out</option><option value="damaged">Damaged</option><option value="expired_disposal">Expired disposal</option></Select></Field>}
        {action === 'transfer' && <Field label="To location" required error={err.toLocation}><Input list="locs2" value={v.toLocation} onChange={set('toLocation')} error={err.toLocation} /><datalist id="locs2">{locations.map((l) => <option key={l} value={l} />)}</datalist></Field>}
        <Field label={action === 'transfer' ? 'Note' : 'Reason'} required={action !== 'transfer'} error={err.reason}><Textarea rows={2} value={v.reason} onChange={set('reason')} error={err.reason} /></Field>
      </form>
    </Modal>
  );
}

function BatchesTab({ locations, reloadAlerts }) {
  const { can } = useAuth();
  const { date } = useSettings();
  const list = useList('/batches', { search: '', status: '', location: '' });
  const [act, setAct] = useState({ action: null, batch: null });
  const w = can('inventory:write');
  const columns = [
    { key: 'medicine', header: 'Medicine', primary: true, render: (b) => <div className="min-w-0"><p className="truncate font-medium">{b.medicine?.name} {b.medicine?.strength}</p><p className="text-xs text-ink-500">Batch {b.batchNumber}</p></div> },
    { key: 'quantity', header: 'Qty', render: (b) => num(b.quantity) },
    { key: 'location', header: 'Location', render: (b) => b.location || '—' },
    { key: 'expiry', header: 'Expiry', render: (b) => <div><p>{date(b.expiryDate)}</p><p className="text-xs text-ink-400">{b.daysToExpiry >= 0 ? `${b.daysToExpiry} days left` : `${Math.abs(b.daysToExpiry)} days ago`}</p></div> },
    { key: 'status', header: 'Status', render: (b) => <StatusBadge status={b.expiryStatus} /> },
    ...(w ? [{
      key: 'actions', header: '', align: 'right',
      render: (b) => (
        <RowActions>
          <IconBtn icon={ArrowUpFromLine} label="Stock out" onClick={() => setAct({ action: 'out', batch: b })} />
          <IconBtn icon={SlidersHorizontal} label="Adjust" onClick={() => setAct({ action: 'adjust', batch: b })} />
          <IconBtn icon={Truck} label="Transfer" onClick={() => setAct({ action: 'transfer', batch: b })} />
        </RowActions>
      ),
    }] : []),
  ];
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchInput className="flex-1" value={list.filters.search} onChange={(v) => list.setFilter('search', v)} placeholder="Search medicine or batch…" />
        <select className="btn-ghost h-[42px] rounded-full" value={list.filters.status} onChange={(e) => list.setFilter('status', e.target.value)} aria-label="Expiry status"><option value="">All expiry</option><option value="valid">Valid</option><option value="expiring">Expiring soon</option><option value="expired">Expired</option></select>
        <select className="btn-ghost h-[42px] rounded-full" value={list.filters.location} onChange={(e) => list.setFilter('location', e.target.value)} aria-label="Location"><option value="">All locations</option>{locations.map((l) => <option key={l}>{l}</option>)}</select>
      </div>
      <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload}
        empty={<EmptyState title="No batches found" message="Add stock to create a batch." />}
        pagination={{ page: list.page, totalPages: list.meta.totalPages, total: list.meta.total, pageSize: list.pageSize, setPage: list.setPage, setPageSize: list.setPageSize }} />
      <BatchActionModal action={act.action} batch={act.batch} locations={locations} onClose={() => setAct({ action: null, batch: null })} onDone={() => { list.reload(); reloadAlerts(); }} />
    </div>
  );
}

function AlertsTab({ data, loading }) {
  const { date } = useSettings();
  const { money } = useSettings();
  if (loading && !data) return <div className="card p-6 text-sm text-ink-500">Loading alerts…</div>;
  if (!data) return null;
  const Section = ({ icon: Icon, tone, title, items, render }) => (
    <section className="card p-4">
      <h3 className="mb-3 flex items-center gap-2 font-semibold"><span className={`flex h-8 w-8 items-center justify-center rounded-full ${tone}`}><Icon className="h-4 w-4" /></span>{title} <Badge>{items.length}</Badge></h3>
      {items.length ? <ul className="divide-y divide-ink-100 text-sm">{items.map(render)}</ul> : <p className="text-sm text-ink-400">Nothing to flag.</p>}
    </section>
  );
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Section icon={AlertTriangle} tone="bg-warn-soft text-warn" title="Low stock" items={data.lowStock} render={(m) => <li key={m._id} className="flex justify-between gap-3 py-2"><span className="truncate">{m.name} {m.strength}</span><span className="shrink-0 text-ink-500">{m.stockQuantity} / min {m.minStockLevel}</span></li>} />
      <Section icon={PackageX} tone="bg-bad-soft text-bad" title="Out of stock" items={data.outOfStock} render={(m) => <li key={m._id} className="flex justify-between gap-3 py-2"><span className="truncate">{m.name} {m.strength}</span><span className="shrink-0 text-ink-500">{m.medicineId}</span></li>} />
      <Section icon={CalendarClock} tone="bg-warn-soft text-warn" title={`Expiring within ${data.expiryAlertDays} days`} items={data.expiring} render={(b) => <li key={b._id} className="flex justify-between gap-3 py-2"><span className="truncate">{b.medicine?.name} · {b.batchNumber}</span><span className="shrink-0 text-ink-500">{b.quantity} · {date(b.expiryDate)}</span></li>} />
      <Section icon={Ban} tone="bg-bad-soft text-bad" title={`Expired (stock value ${money(data.expiredValue)})`} items={data.expired} render={(b) => <li key={b._id} className="flex justify-between gap-3 py-2"><span className="truncate">{b.medicine?.name} · {b.batchNumber}</span><span className="shrink-0 text-ink-500">{b.quantity} · {date(b.expiryDate)}</span></li>} />
    </div>
  );
}

function HistoryTab() {
  const { settings } = useSettings();
  const list = useList('/inventory/history', { search: '', type: '' });
  const columns = [
    { key: 'createdAt', header: 'When', primary: true, render: (t) => formatDateTime(t.createdAt, settings?.dateFormat, settings?.timezone) },
    { key: 'medicine', header: 'Medicine', render: (t) => `${t.medicine?.name || '—'} ${t.medicine?.strength || ''}` },
    { key: 'type', header: 'Type', render: (t) => <Badge tone={t.quantity >= 0 ? 'green' : 'red'}>{TYPE_LABEL[t.type] || t.type}</Badge> },
    { key: 'quantity', header: 'Change', render: (t) => <b className={t.quantity >= 0 ? 'text-green-700' : 'text-bad'}>{t.quantity > 0 ? '+' : ''}{num(t.quantity)}</b> },
    { key: 'balanceAfter', header: 'Balance', render: (t) => num(t.balanceAfter) },
    { key: 'reason', header: 'Reason / ref', render: (t) => t.reference || t.reason || '—' },
    { key: 'by', header: 'By', render: (t) => t.performedBy?.name || '—' },
  ];
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchInput className="flex-1" value={list.filters.search} onChange={(v) => list.setFilter('search', v)} placeholder="Search medicine, batch or reference…" />
        <select className="btn-ghost h-[42px] rounded-full" value={list.filters.type} onChange={(e) => list.setFilter('type', e.target.value)} aria-label="Movement type"><option value="">All movements</option>{Object.entries(TYPE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload} rowKey={(t) => t._id}
        pagination={{ page: list.page, totalPages: list.meta.totalPages, total: list.meta.total, pageSize: list.pageSize, setPage: list.setPage, setPageSize: list.setPageSize }} />
    </div>
  );
}

export default function Inventory() {
  const { can } = useAuth();
  const toast = useToast();
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') || 'batches';
  const { data: alerts, loading: alertsLoading, reload: reloadAlerts } = useFetch('/inventory/alerts', {});
  const { data: locations, reload: reloadLocs } = useFetch('/batches/locations', {});
  const [stockIn, setStockIn] = useState(false);
  const [bump, setBump] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const alertCount = alerts ? alerts.lowStock.length + alerts.outOfStock.length + alerts.expiring.length + alerts.expired.length : undefined;

  const refresh = async () => {
    setRefreshing(true);
    try { await api.post('/inventory/refresh'); toast.success('Inventory re-checked'); reloadAlerts(); setBump((b) => b + 1); }
    catch (e) { toast.error(parseError(e).message); } finally { setRefreshing(false); }
  };

  return (
    <div className="space-y-5">
      <PageHeader title="Inventory" subtitle="Batch-level stock with first-expiry-first-out selling." actions={can('inventory:write') && (
        <>
          <button className="btn-ghost" onClick={refresh} disabled={refreshing}><RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />Re-check expiry</button>
          <button className="btn-primary" onClick={() => setStockIn(true)}><Plus className="h-4 w-4" /><ArrowDownToLine className="h-4 w-4" />Stock in</button>
        </>
      )} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={AlertTriangle} tone="yellow" label="Low stock" value={num(alerts?.lowStock.length)} loading={!alerts} />
        <StatCard icon={PackageX} tone="red" label="Out of stock" value={num(alerts?.outOfStock.length)} loading={!alerts} />
        <StatCard icon={CalendarClock} tone="yellow" label="Expiring soon" value={num(alerts?.expiring.length)} loading={!alerts} />
        <StatCard icon={Ban} tone="red" label="Expired batches" value={num(alerts?.expired.length)} loading={!alerts} />
      </div>
      <Tabs value={tab} onChange={(v) => setSp({ tab: v })} tabs={[{ value: 'batches', label: 'Batches' }, { value: 'alerts', label: 'Alerts', count: alertCount }, { value: 'history', label: 'Movement history' }]} />
      {tab === 'batches' && <BatchesTab key={bump} locations={locations || []} reloadAlerts={reloadAlerts} />}
      {tab === 'alerts' && <AlertsTab data={alerts} loading={alertsLoading} />}
      {tab === 'history' && <HistoryTab key={bump} />}
      <StockInModal open={stockIn} onClose={() => setStockIn(false)} locations={locations || []} onDone={() => { reloadAlerts(); reloadLocs(); setBump((b) => b + 1); }} />
    </div>
  );
}
