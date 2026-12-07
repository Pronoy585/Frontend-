import { useEffect, useState } from 'react';
import { Printer, Undo2, Ban, CreditCard, CheckCircle2 } from 'lucide-react';
import api, { openPdf, parseError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { Modal } from './ui/Modal';
import { DetailRow, Spinner, StatusBadge } from './ui/Display';
import { Textarea } from './ui/Form';
import PaymentFields, { emptyPayment, paymentBody, validatePayment } from './PaymentFields';
import { num } from '../utils/format';

/** Sale / order detail with invoice, payments and cancel/refund/complete actions. */
export default function SaleDetailModal({ id, onClose, onChanged }) {
  const { can } = useAuth();
  const { money, dateTime } = useSettings();
  const toast = useToast();
  const [sale, setSale] = useState(null);
  const [mode, setMode] = useState(null); // 'pay' | 'void' | 'complete'
  const [pay, setPay] = useState(emptyPayment());
  const [payErr, setPayErr] = useState({});
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api.get(`/sales/${id}`).then((r) => setSale(r.data.data)).catch((e) => { toast.error(parseError(e).message); onClose(); });
  useEffect(() => { setSale(null); setMode(null); setReason(''); if (id) load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const due = sale ? Math.max(Math.round((sale.grandTotal - sale.amountPaid) * 100) / 100, 0) : 0;
  const startMode = (m) => { setMode(m); setPay(emptyPayment(due || '')); setPayErr({}); setReason(''); };

  const run = async (fn, okMsg) => {
    setBusy(true);
    try { await fn(); toast.success(okMsg); setMode(null); await load(); onChanged?.(); }
    catch (e) { toast.error(parseError(e).message); } finally { setBusy(false); }
  };
  const submitPay = () => {
    const e = validatePayment(pay); setPayErr(e); if (Object.keys(e).length) return;
    if (mode === 'pay') run(() => api.post('/payments', { saleId: id, ...paymentBody(pay) }), 'Payment recorded');
    else run(() => api.patch(`/orders/${id}/status`, { status: 'completed', payments: [paymentBody(pay)] }), 'Order completed');
  };
  const submitVoid = () => {
    if (reason.trim().length < 3) return toast.error('Please give a reason');
    const isOrderCancel = sale.status === 'pending';
    run(() => api.post(`/sales/${id}/${isOrderCancel ? 'cancel' : 'refund'}`, { reason }), isOrderCancel ? 'Order cancelled' : 'Sale refunded and stock restored');
  };

  const s = sale;
  const canVoid = s && (s.status === 'pending' ? can('orders:write') || can('sales:refund') : s.status === 'completed' && can('sales:refund'));
  return (
    <Modal open={!!id} onClose={onClose} size="lg" title={s ? s.invoiceNumber : 'Sale'} subtitle={s && dateTime(s.completedAt || s.createdAt)}>
      {!s ? <div className="flex justify-center py-12"><Spinner /></div> : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2"><StatusBadge status={s.status} /><StatusBadge status={s.paymentStatus} />
            <div className="ml-auto flex flex-wrap gap-2">
              <button className="btn-ghost btn-sm" onClick={() => openPdf(`/sales/${id}/invoice.pdf`).catch((e) => toast.error(parseError(e).message))}><Printer className="h-4 w-4" />Invoice PDF</button>
              {s.status === 'pending' && can('orders:write') && <button className="btn-dark btn-sm" onClick={() => startMode('complete')}><CheckCircle2 className="h-4 w-4" />Complete</button>}
              {s.status === 'completed' && due > 0 && can('payments:write') && <button className="btn-dark btn-sm" onClick={() => startMode('pay')}><CreditCard className="h-4 w-4" />Record payment</button>}
              {canVoid && <button className="btn-danger btn-sm" onClick={() => startMode('void')}>{s.status === 'pending' ? <Ban className="h-4 w-4" /> : <Undo2 className="h-4 w-4" />}{s.status === 'pending' ? 'Cancel order' : 'Refund'}</button>}
            </div>
          </div>

          <div className="grid gap-x-8 sm:grid-cols-2">
            <div><DetailRow label="Customer">{s.customer ? `${s.customer.name} · ${s.customer.phone}` : 'Walk-in'}</DetailRow><DetailRow label="Cashier">{s.cashier?.name}</DetailRow>{s.notes && <DetailRow label="Note">{s.notes}</DetailRow>}{s.cancelReason && <DetailRow label="Reason">{s.cancelReason}</DetailRow>}</div>
            <div><DetailRow label="Subtotal">{money(s.subtotal)}</DetailRow>{s.discountAmount > 0 && <DetailRow label="Discount">-{money(s.discountAmount)}</DetailRow>}{s.taxAmount > 0 && <DetailRow label="Tax">{money(s.taxAmount)}</DetailRow>}<DetailRow label="Total"><b>{money(s.grandTotal)}</b></DetailRow><DetailRow label="Paid">{money(s.amountPaid)}</DetailRow>{due > 0 && s.status !== 'cancelled' && s.status !== 'refunded' && <DetailRow label="Due"><b className="text-bad">{money(due)}</b></DetailRow>}</div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-ink-100">
            <table className="w-full min-w-[420px] text-sm">
              <thead className="bg-ink-100/60 text-left text-xs text-ink-500"><tr><th className="px-3 py-2">Item</th><th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2 text-right">Price</th><th className="px-3 py-2 text-right">Total</th></tr></thead>
              <tbody>{s.items.map((i) => (
                <tr key={i._id} className="border-t border-ink-100">
                  <td className="px-3 py-2"><p className="font-medium">{i.medicineName}</p>{i.allocations?.length > 0 && <p className="text-[11px] text-ink-400">Batches: {i.allocations.map((a) => `${a.batchNumber}×${a.quantity}`).join(', ')}</p>}</td>
                  <td className="px-3 py-2 text-right">{num(i.quantity)}</td><td className="px-3 py-2 text-right">{money(i.unitPrice)}</td><td className="px-3 py-2 text-right">{money(i.lineTotal)}</td>
                </tr>))}</tbody>
            </table>
          </div>

          {s.payments?.length > 0 && (
            <div><h3 className="mb-2 text-sm font-semibold">Payments</h3>
              <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100 text-sm">{s.payments.map((p) => (
                <li key={p._id} className="flex flex-wrap justify-between gap-2 px-3 py-2"><span className="uppercase">{p.method}{p.provider ? ` · ${p.provider}` : ''}</span><span className="text-ink-500">{p.reference || ''}</span><span className="text-ink-500">{dateTime(p.paidAt)}</span><b className={p.type === 'refund' ? 'text-bad' : ''}>{p.type === 'refund' ? '-' : ''}{money(p.amount)}</b></li>))}</ul>
            </div>
          )}

          {(mode === 'pay' || mode === 'complete') && (
            <div className="space-y-3 rounded-2xl bg-canvas p-4">
              <h3 className="text-sm font-semibold">{mode === 'pay' ? 'Record a payment' : 'Complete order — take payment'}</h3>
              <PaymentFields value={pay} onChange={setPay} errors={payErr} />
              <div className="flex justify-end gap-2"><button className="btn-ghost btn-sm" onClick={() => setMode(null)}>Cancel</button><button className="btn-primary btn-sm" disabled={busy} onClick={submitPay}>{mode === 'pay' ? 'Save payment' : 'Complete order'}</button></div>
            </div>
          )}
          {mode === 'void' && (
            <div className="space-y-3 rounded-2xl bg-bad-soft p-4">
              <h3 className="text-sm font-semibold text-red-800">{s.status === 'pending' ? 'Cancel this order' : 'Refund this sale'}</h3>
              <p className="text-xs text-red-800">{s.status === 'pending' ? 'Reserved stock is returned.' : 'Stock returns to its original batches and any money received is recorded as refunded.'}</p>
              <Textarea rows={2} placeholder="Reason (required)" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="Reason" />
              <div className="flex justify-end gap-2"><button className="btn-ghost btn-sm" onClick={() => setMode(null)}>Keep</button><button className="btn-danger btn-sm" disabled={busy} onClick={submitVoid}>Confirm</button></div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
