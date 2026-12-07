import { useMemo } from 'react';
import { z } from 'zod';
import ResourcePage from '../components/ui/ResourcePage';
import { Badge, DetailRow, StatusBadge } from '../components/ui/Display';
import { useSettings } from '../context/SettingsContext';

const phone = z.string().trim().min(6, 'Enter a valid phone number').regex(/^[0-9+\-()\s]+$/, 'Enter a valid phone number');
const schema = z.object({
  name: z.string().trim().min(2, 'Enter the supplier name'), contactPerson: z.string().optional(), phone,
  email: z.string().trim().email('Enter a valid email').or(z.literal('')), city: z.string().optional(), address: z.string().optional(), notes: z.string().optional(),
});

export default function Suppliers() {
  const { money, date } = useSettings();
  const config = useMemo(() => ({
    title: 'Suppliers', subtitle: 'Vendors, purchase history and what you owe.', noun: 'Supplier', endpoint: '/suppliers', perm: 'suppliers',
    searchPlaceholder: 'Search by name, contact or phone…', schema,
    defaults: { name: '', contactPerson: '', phone: '', email: '', city: '', address: '', notes: '' },
    toForm: (r) => ({ name: r.name, contactPerson: r.contactPerson || '', phone: r.phone, email: r.email || '', city: r.city || '', address: r.address || '', notes: r.notes || '' }),
    fields: [
      { name: 'name', label: 'Company name', required: true }, { name: 'contactPerson', label: 'Contact person' },
      { name: 'phone', label: 'Phone', required: true, type: 'tel' }, { name: 'email', label: 'Email', type: 'email' },
      { name: 'city', label: 'City' }, { name: 'address', label: 'Address' }, { name: 'notes', label: 'Notes', type: 'textarea', full: true },
    ],
    filters: [{ key: 'hasBalance', label: 'Balance', options: [['', 'All suppliers'], ['true', 'We owe money']] }],
    initialFilters: { hasBalance: '' },
    columns: () => [
      { key: 'name', header: 'Supplier', primary: true, render: (r) => <div className="min-w-0"><p className="truncate font-medium">{r.name}</p><p className="truncate text-xs text-ink-500">{r.contactPerson || '—'}</p></div> },
      { key: 'phone', header: 'Phone' }, { key: 'city', header: 'City' },
      { key: 'totalPurchased', header: 'Total purchased', render: (r) => money(r.totalPurchased) },
      { key: 'outstandingBalance', header: 'We owe', render: (r) => (r.outstandingBalance > 0 ? <Badge tone="yellow">{money(r.outstandingBalance)}</Badge> : <span className="text-ink-400">—</span>) },
    ],
    detail: {
      render: (s) => (
        <div className="space-y-5">
          <div className="grid gap-x-8 sm:grid-cols-2">
            <div><DetailRow label="Contact">{s.contactPerson}</DetailRow><DetailRow label="Phone">{s.phone}</DetailRow><DetailRow label="Email">{s.email}</DetailRow><DetailRow label="Address">{[s.address, s.city].filter(Boolean).join(', ')}</DetailRow></div>
            <div><DetailRow label="Total purchased">{money(s.totalPurchased)}</DetailRow><DetailRow label="Outstanding">{money(s.outstandingBalance)}</DetailRow></div>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold">Purchases</h3>
            {s.purchaseHistory?.length ? (
              <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100 text-sm">
                {s.purchaseHistory.map((p) => <li key={p._id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"><span className="font-medium">{p.poNumber}</span><span className="text-ink-500">{date(p.createdAt)}</span><span>{money(p.totalAmount)}</span><StatusBadge status={p.status} /></li>)}
              </ul>
            ) : <p className="text-sm text-ink-500">No purchases yet.</p>}
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold">Payments made</h3>
            {s.paymentRecords?.length ? (
              <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100 text-sm">
                {s.paymentRecords.map((p) => <li key={p._id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"><span>{date(p.paidAt)}</span><span className="uppercase text-ink-500">{p.method}</span><span className="font-medium">{money(p.amount)}</span></li>)}
              </ul>
            ) : <p className="text-sm text-ink-500">No payments recorded.</p>}
          </div>
        </div>
      ),
    },
  }), [money, date]);
  return <ResourcePage config={config} />;
}
