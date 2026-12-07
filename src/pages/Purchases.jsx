import { useEffect, useMemo, useState } from 'react';
import { Plus, Eye, Trash2, Printer, PackageCheck, Ban, CreditCard } from 'lucide-react';
import api, { openPdf, parseError } from '../api/client';
import useList from '../hooks/useList';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, SearchInput, StatusBadge, DetailRow, Spinner } from '../components/ui/Display';
import DataTable, { RowActions, IconBtn } from '../components/ui/DataTable';
import { Modal, ConfirmDialog } from '../components/ui/Modal';
import { Field, Input, Select, Textarea } from '../components/ui/Form';
import MedicineSelect from '../components/ui/MedicineSelect';
import PaymentFields, { emptyPayment, paymentBody, validatePayment } from '../components/PaymentFields';
import { num, toInputDate } from '../utils/format';

const blankLine = () => ({ key: Math.random().toString(36).slice(2), medicine: null, batchNumber: '', quantity: '', purchasePrice: '', manufacturingDate: '', expiryDate: '' });
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

function PurchaseForm({ open, onClose, onSaved }) {
  const toast = useToast();
  const { money } = useSettings();
  const { data: suppliers } = useFetch('/suppliers', { limit: 100, sort: 'name' }, { enabled: open });
  const [supplierId, setSupplierId] = useState('');
  const [lines, setLines] = useState([blankLine()]);
  const [discount, setDiscount] = useState('');
  const [tax, setTax] = useState('');
  const [expected, setExpected] = useState('');
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState('ordered');
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setSupplierId(''); setLines([blankLine()]); setDiscount(''); setTax(''); setExpected(''); setNotes(''); setStatus('ordered'); setErrs({}); } }, [open]);

  const patch = (key, p) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...p } : l)));
  const subtotal = r2(lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.purchasePrice) || 0), 0));
  const total = r2(Math.max(subtotal - (Number(discount) || 0), 0) + (Number(tax) || 0));

  const submit = async () => {
    const e = {};
    if (!supplierId) e.supplier = 'Choose a supplier';
    lines.forEach((l, i) => {
      if (!l.medicine) e[`m${i}`] = 'Choose a medicine';
      if (!l.batchNumber.trim()) e[`b${i}`] = 'Required';
      if (!(Number(l.quantity) >= 1)) e[`q${i}`] = 'Min 1';
      if (l.purchasePrice === '' || Number(l.purchasePrice) < 0) e[`p${i}`] = 'Required';
      if (!l.expiryDate) e[`e${i}`] = 'Required';
    });
    setErrs(e);
    if (Object.keys(e).length) return toast.error('Please fix the highlighted fields');
    setBusy(true);
    try {
      await api.post('/purchases', {
        supplierId, status, notes: notes || undefined, expectedDate: expected || undefined, discountAmount: Number(discount) || 0, taxAmount: Number(tax) || 0,
        items: lines.map((l) => ({ medicineId: l.medicine._id, batchNumber: l.batchNumber, quantity: Number(l.quantity), purchasePrice: Number(l.purchasePrice), manufacturingDate: l.manufacturingDate || undefined, expiryDate: l.expiryDate })),
      });
      toast.success('Purchase created'); onSaved(); onClose();
    } catch (er) { toast.error(parseError(er).message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} size="xl" title="New purchase order" subtitle="Stock is added when you mark the order as received."
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy} onClick={submit}>Create purchase</button></>}>
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Supplier" required error={errs.supplier}><Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} error={errs.supplier}><option value="">Select supplier</option>{(suppliers || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}</Select></Field>
          <Field label="Expected delivery"><Input type="date" value={expected} onChange={(e) => setExpected(e.target.value)} /></Field>
          <Field label="Save as"><Select value={status} onChange={(e) => setStatus(e.target.value)}><option value="ordered">Ordered</option><option value="draft">Draft</option></Select></Field>
        </div>

        <div className="space-y-3">
          {lines.map((l, i) => (
            <div key={l.key} className="rounded-2xl bg-canvas p-3">
              <div className="grid gap-3 md:grid-cols-12">
                <Field label="Medicine" error={errs[`m${i}`]} className="md:col-span-5"><MedicineSelect value={l.medicine} onChange={(m) => patch(l.key, { medicine: m, purchasePrice: l.purchasePrice === '' && m ? m.purchasePrice : l.purchasePrice })} error={errs[`m${i}`]} /></Field>
                <Field label="Batch no." error={errs[`b${i}`]} className="md:col-span-3"><Input value={l.batchNumber} onChange={(e) => patch(l.key, { batchNumber: e.target.value })} error={errs[`b${i}`]} /></Field>
                <Field label="Qty" error={errs[`q${i}`]} className="md:col-span-2"><Input type="number" min="1" value={l.quantity} onChange={(e) => patch(l.key, { quantity: e.target.value })} error={errs[`q${i}`]} /></Field>
                <Field label="Unit cost" error={errs[`p${i}`]} className="md:col-span-2"><Input type="number" min="0" step="0.01" value={l.purchasePrice} onChange={(e) => patch(l.key, { purchasePrice: e.target.value })} error={errs[`p${i}`]} /></Field>
                <Field label="Mfg date" className="md:col-span-3"><Input type="date" value={l.manufacturingDate} onChange={(e) => patch(l.key, { manufacturingDate: e.target.value })} /></Field>
                <Field label="Expiry date" error={errs[`e${i}`]} className="md:col-span-3"><Input type="date" value={l.expiryDate} onChange={(e) => patch(l.key, { expiryDate: e.target.value })} error={errs[`e${i}`]} /></Field>
                <div className="flex items-end justify-between md:col-span-6"><p className="pb-2 text-sm text-ink-500">Line total <b className="text-ink">{money(r2((Number(l.quantity) || 0) * (Number(l.purchasePrice) || 0)))}</b></p>
                  {lines.length > 1 && <button className="mb-1 rounded-full p-2 text-ink-400 hover:bg-bad-soft hover:text-bad" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} aria-label="Remove line"><Trash2 className="h-4 w-4" /></button>}</div>
              </div>
            </div>
          ))}
          <button className="btn-ghost btn-sm" onClick={() => setLines((ls) => [...ls, blankLine()])}><Plus className="h-4 w-4" />Add line</button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Notes"><Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
          <div className="space-y-2 rounded-2xl bg-canvas p-4 text-sm">
            <div className="flex justify-between"><span className="text-ink-500">Subtotal</span><b>{money(subtotal)}</b></div>
            <div className="flex items-center justify-between gap-3"><span className="text-ink-500">Discount</span><Input className="!w-28 text-right" type="number" min="0" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} aria-label="Discount" /></div>
            <div className="flex items-center justify-between gap-3"><span className="text-ink-500">Tax</span><Input className="!w-28 text-right" type="number" min="0" step="0.01" value={tax} onChange={(e) => setTax(e.target.value)} aria-label="Tax" /></div>
            <div className="flex justify-between border-t border-ink-200 pt-2 text-base"><span>Total</span><b>{money(total)}</b></div>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function PurchaseDetail({ id, onClose, onChanged }) {
  const { can } = useAuth();
  const { money, date } = useSettings();
  const toast = useToast();
  const [p, setP] = useState(null);
  const [mode, setMode] = useState(null);
  const [pay, setPay] = useState(emptyPayment());
  const [payErr, setPayErr] = useState({});
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () => api.get(`/purchases/${id}`).then((r) => setP(r.data.data)).catch((e) => { toast.error(parseError(e).message); onClose(); });
  useEffect(() => { setP(null); setMode(null); if (id) load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const due = p ? r2(Math.max(p.totalAmount - p.amountPaid, 0)) : 0;
  const run = async (fn, msg) => { setBusy(true); try { await fn(); toast.success(msg); setMode(null); await load(); onChanged(); } catch (e) { toast.error(parseError(e).message); } finally { setBusy(false); } };
  const submitPay = () => { const e = validatePayment(pay); setPayErr(e); if (Object.keys(e).length) return; run(() => api.post('/payments', { supplierId: p.supplier._id, purchaseId: p._id, ...paymentBody(pay) }), 'Payment recorded'); };

  return (
    <Modal open={!!id} onClose={onClose} size="lg" title={p?.poNumber || 'Purchase'} subtitle={p && p.supplier?.name}>
      {!p ? <div className="flex justify-center py-12"><Spinner /></div> : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2"><StatusBadge status={p.status} /><StatusBadge status={p.paymentStatus} />
            <div className="ml-auto flex flex-wrap gap-2">
              <button className="btn-ghost btn-sm" onClick={() => openPdf(`/purchases/${id}/invoice.pdf`).catch((e) => toast.error(parseError(e).message))}><Printer className="h-4 w-4" />PDF</button>
              {['ordered', 'draft'].includes(p.status) && can('purchases:receive') && <button className="btn-dark btn-sm" disabled={busy} onClick={() => run(() => api.post(`/purchases/${id}/receive`), 'Received — stock updated')}><PackageCheck className="h-4 w-4" />Receive</button>}
              {p.status === 'received' && due > 0 && can('payments:write') && <button className="btn-dark btn-sm" onClick={() => { setMode('pay'); setPay(emptyPayment(due)); setPayErr({}); }}><CreditCard className="h-4 w-4" />Pay supplier</button>}
              {['ordered', 'draft'].includes(p.status) && can('purchases:cancel') && <button className="btn-danger btn-sm" onClick={() => setMode('cancel')}><Ban className="h-4 w-4" />Cancel</button>}
            </div>
          </div>
          <div className="grid gap-x-8 sm:grid-cols-2">
            <div><DetailRow label="Ordered">{date(p.orderDate)}</DetailRow><DetailRow label="Expected">{p.expectedDate && date(p.expectedDate)}</DetailRow><DetailRow label="Received">{p.receivedAt && date(p.receivedAt)}</DetailRow>{p.notes && <DetailRow label="Notes">{p.notes}</DetailRow>}</div>
            <div><DetailRow label="Subtotal">{money(p.subtotal)}</DetailRow>{p.discountAmount > 0 && <DetailRow label="Discount">-{money(p.discountAmount)}</DetailRow>}{p.taxAmount > 0 && <DetailRow label="Tax">{money(p.taxAmount)}</DetailRow>}<DetailRow label="Total"><b>{money(p.totalAmount)}</b></DetailRow><DetailRow label="Paid">{money(p.amountPaid)}</DetailRow>{due > 0 && p.status !== 'cancelled' && <DetailRow label="Due"><b className="text-bad">{money(due)}</b></DetailRow>}</div>
          </div>
          <div className="overflow-x-auto rounded-xl border border-ink-100">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-ink-100/60 text-left text-xs text-ink-500"><tr><th className="px-3 py-2">Medicine</th><th className="px-3 py-2">Batch</th><th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2 text-right">Cost</th><th className="px-3 py-2">Expiry</th><th className="px-3 py-2 text-right">Total</th></tr></thead>
              <tbody>{p.items.map((i) => <tr key={i._id} className="border-t border-ink-100"><td className="px-3 py-2 font-medium">{i.medicineName}</td><td className="px-3 py-2">{i.batchNumber}</td><td className="px-3 py-2 text-right">{num(i.quantity)}</td><td className="px-3 py-2 text-right">{money(i.purchasePrice)}</td><td className="px-3 py-2">{date(i.expiryDate)}</td><td className="px-3 py-2 text-right">{money(i.lineTotal)}</td></tr>)}</tbody>
            </table>
          </div>
          {mode === 'pay' && <div className="space-y-3 rounded-2xl bg-canvas p-4"><h3 className="text-sm font-semibold">Pay supplier</h3><PaymentFields value={pay} onChange={setPay} errors={payErr} /><div className="flex justify-end gap-2"><button className="btn-ghost btn-sm" onClick={() => setMode(null)}>Cancel</button><button className="btn-primary btn-sm" disabled={busy} onClick={submitPay}>Save payment</button></div></div>}
          {mode === 'cancel' && <div className="space-y-3 rounded-2xl bg-bad-soft p-4"><h3 className="text-sm font-semibold text-red-800">Cancel this purchase</h3><Textarea rows={2} placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason" /><div className="flex justify-end gap-2"><button className="btn-ghost btn-sm" onClick={() => setMode(null)}>Keep</button><button className="btn-danger btn-sm" disabled={busy} onClick={() => run(() => api.post(`/purchases/${id}/cancel`, { reason }), 'Purchase cancelled')}>Confirm</button></div></div>}
        </div>
      )}
    </Modal>
  );
}

export default function Purchases() {
  const { can } = useAuth();
  const { money, date } = useSettings();
  const list = useList('/purchases', { search: '', status: '', paymentStatus: '' });
  const [form, setForm] = useState(false);
  const [open, setOpen] = useState(null);
  const columns = useMemo(() => [
    { key: 'poNumber', header: 'PO', primary: true, render: (p) => <div><p className="font-medium">{p.poNumber}</p><p className="text-xs text-ink-500">{date(p.orderDate || p.createdAt)}</p></div> },
    { key: 'supplier', header: 'Supplier', render: (p) => p.supplier?.name || '—' },
    { key: 'itemCount', header: 'Items', render: (p) => num(p.itemCount) },
    { key: 'totalAmount', header: 'Total', render: (p) => <b>{money(p.totalAmount)}</b> },
    { key: 'paymentStatus', header: 'Payment', render: (p) => <StatusBadge status={p.paymentStatus} /> },
    { key: 'status', header: 'Status', render: (p) => (p.status === 'cancelled' ? <StatusBadge status="cancelled" /> : <StatusBadge status={p.status} />) },
    { key: 'actions', header: '', align: 'right', render: (p) => <RowActions><IconBtn icon={Eye} label="View" onClick={() => setOpen(p._id)} /></RowActions> },
  ], [money, date]);
  return (
    <div className="space-y-5">
      <PageHeader title="Purchases" subtitle="Order from suppliers and receive stock into batches." actions={can('purchases:write') && <button className="btn-primary" onClick={() => setForm(true)}><Plus className="h-4 w-4" />New purchase</button>} />
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchInput className="flex-1" value={list.filters.search} onChange={(v) => list.setFilter('search', v)} placeholder="Search PO number or supplier…" />
        <select className="btn-ghost h-[42px] rounded-full" value={list.filters.status} onChange={(e) => list.setFilter('status', e.target.value)} aria-label="Status"><option value="">All statuses</option><option value="draft">Draft</option><option value="ordered">Ordered</option><option value="received">Received</option><option value="cancelled">Cancelled</option></select>
        <select className="btn-ghost h-[42px] rounded-full" value={list.filters.paymentStatus} onChange={(e) => list.setFilter('paymentStatus', e.target.value)} aria-label="Payment"><option value="">All payments</option><option value="unpaid">Unpaid</option><option value="partial">Partial</option><option value="paid">Paid</option></select>
      </div>
      <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload} onRowClick={(p) => setOpen(p._id)}
        pagination={{ page: list.page, totalPages: list.meta.totalPages, total: list.meta.total, pageSize: list.pageSize, setPage: list.setPage, setPageSize: list.setPageSize }} />
      <PurchaseForm open={form} onClose={() => setForm(false)} onSaved={list.reload} />
      <PurchaseDetail id={open} onClose={() => setOpen(null)} onChanged={list.reload} />
    </div>
  );
}
