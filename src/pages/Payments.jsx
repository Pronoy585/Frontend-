import { useState } from 'react';
import { Plus, ArrowDownLeft, ArrowUpRight, Undo2 } from 'lucide-react';
import api, { parseError } from '../api/client';
import useList from '../hooks/useList';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, SearchInput, Badge, StatCard } from '../components/ui/Display';
import DataTable from '../components/ui/DataTable';
import { Modal } from '../components/ui/Modal';
import { Field, Select } from '../components/ui/Form';
import PaymentFields, { emptyPayment, paymentBody, validatePayment } from '../components/PaymentFields';

const TYPE = { sale: ['green', 'Sale'], refund: ['red', 'Refund'], purchase: ['yellow', 'Purchase'], supplier_payment: ['yellow', 'Supplier payment'] };

function SupplierPayModal({ open, onClose, onDone }) {
  const toast = useToast();
  const { data: suppliers } = useFetch('/suppliers', { limit: 100, hasBalance: 'true' }, { enabled: open });
  const [supplierId, setSupplierId] = useState('');
  const [pay, setPay] = useState(emptyPayment());
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const sup = (suppliers || []).find((s) => s._id === supplierId);
  const { money } = useSettings();
  const submit = async () => {
    const e = validatePayment(pay); if (!supplierId) e.supplier = 'Choose a supplier'; setErr(e); if (Object.keys(e).length) return;
    setBusy(true);
    try { await api.post('/payments', { supplierId, ...paymentBody(pay) }); toast.success('Payment recorded'); setSupplierId(''); setPay(emptyPayment()); onDone(); onClose(); }
    catch (er) { toast.error(parseError(er).message); } finally { setBusy(false); }
  };
  return (
    <Modal open={open} onClose={onClose} title="Pay a supplier" subtitle="Reduces the outstanding balance, oldest received purchase first."
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={busy} onClick={submit}>Record payment</button></>}>
      <div className="space-y-4">
        <Field label="Supplier with a balance" required error={err.supplier} hint={sup ? `We owe ${money(sup.outstandingBalance)}` : undefined}>
          <Select value={supplierId} onChange={(e) => { setSupplierId(e.target.value); const s = (suppliers || []).find((x) => x._id === e.target.value); setPay(emptyPayment(s ? s.outstandingBalance : '')); }} error={err.supplier}>
            <option value="">Select supplier</option>{(suppliers || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </Select>
        </Field>
        <PaymentFields value={pay} onChange={setPay} errors={err} />
      </div>
    </Modal>
  );
}

export default function Payments() {
  const { can } = useAuth();
  const { money, dateTime } = useSettings();
  const list = useList('/payments', { search: '', type: '', method: '' });
  const [open, setOpen] = useState(false);
  const columns = [
    { key: 'paidAt', header: 'Date', primary: true, render: (p) => dateTime(p.paidAt) },
    { key: 'type', header: 'Type', render: (p) => <Badge tone={TYPE[p.type]?.[0]}>{TYPE[p.type]?.[1] || p.type}</Badge> },
    { key: 'ref', header: 'For', render: (p) => p.sale?.invoiceNumber || p.purchase?.poNumber || p.supplier?.name || '—' },
    { key: 'method', header: 'Method', render: (p) => <span className="uppercase">{p.method}{p.provider ? ` · ${p.provider}` : ''}</span> },
    { key: 'reference', header: 'Reference', render: (p) => p.reference || '—' },
    { key: 'amount', header: 'Amount', render: (p) => <b className={p.type === 'refund' ? 'text-bad' : ''}>{p.type === 'refund' ? '-' : ''}{money(p.amount)}</b> },
  ];
  return (
    <div className="space-y-5">
      <PageHeader title="Payments" subtitle="Every payment received, refunded or paid out." actions={can('payments:write') && <button className="btn-primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Pay supplier</button>} />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard icon={ArrowDownLeft} tone="green" label="Received" value={money(list.meta.received)} loading={list.loading && !list.data.length} />
        <StatCard icon={Undo2} tone="red" label="Refunded" value={money(list.meta.refunded)} loading={list.loading && !list.data.length} />
        <StatCard icon={ArrowUpRight} tone="yellow" label="Paid to suppliers" value={money(list.meta.paidOut)} loading={list.loading && !list.data.length} />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchInput className="flex-1" value={list.filters.search} onChange={(v) => list.setFilter('search', v)} placeholder="Search invoice or transaction ID…" />
        <select className="btn-ghost h-[42px] rounded-full" value={list.filters.type} onChange={(e) => list.setFilter('type', e.target.value)} aria-label="Type"><option value="">All types</option><option value="sale">Sale</option><option value="refund">Refund</option><option value="purchase">Purchase</option><option value="supplier_payment">Supplier payment</option></select>
        <select className="btn-ghost h-[42px] rounded-full" value={list.filters.method} onChange={(e) => list.setFilter('method', e.target.value)} aria-label="Method"><option value="">All methods</option><option value="cash">Cash</option><option value="card">Card</option><option value="mfs">Mobile banking</option></select>
      </div>
      <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload}
        pagination={{ page: list.page, totalPages: list.meta.totalPages, total: list.meta.total, pageSize: list.pageSize, setPage: list.setPage, setPageSize: list.setPageSize }} />
      <SupplierPayModal open={open} onClose={() => setOpen(false)} onDone={list.reload} />
    </div>
  );
}
