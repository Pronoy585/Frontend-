import { useMemo } from 'react';
import { z } from 'zod';
import ResourcePage from '../components/ui/ResourcePage';
import { Badge, DetailRow, StatusBadge } from '../components/ui/Display';
import { useSettings } from '../context/SettingsContext';
import { num, toInputDate } from '../utils/format';

const phone = z.string().trim().min(6, 'Enter a valid phone number').regex(/^[0-9+\-()\s]+$/, 'Enter a valid phone number');
const schema = z.object({
  name: z.string().trim().min(2, 'Enter the customer name'), phone,
  email: z.string().trim().email('Enter a valid email').or(z.literal('')), address: z.string().optional(), dateOfBirth: z.string().optional(), notes: z.string().optional(),
});

export default function Customers() {
  const { money, date } = useSettings();
  const config = useMemo(() => ({
    title: 'Customers', subtitle: 'Customer records, purchase history and balances.', noun: 'Customer', endpoint: '/customers', perm: 'customers',
    searchPlaceholder: 'Search by name, phone or email…', schema,
    defaults: { name: '', phone: '', email: '', address: '', dateOfBirth: '', notes: '' },
    toForm: (r) => ({ name: r.name, phone: r.phone, email: r.email || '', address: r.address || '', dateOfBirth: toInputDate(r.dateOfBirth), notes: r.notes || '' }),
    fields: [
      { name: 'name', label: 'Full name', required: true }, { name: 'phone', label: 'Phone', required: true, type: 'tel' },
      { name: 'email', label: 'Email', type: 'email' }, { name: 'dateOfBirth', label: 'Date of birth', type: 'date' },
      { name: 'address', label: 'Address', full: true }, { name: 'notes', label: 'Notes', type: 'textarea', full: true },
    ],
    filters: [{ key: 'hasDue', label: 'Balance', options: [['', 'All customers'], ['true', 'With balance due']] }],
    initialFilters: { hasDue: '' },
    columns: () => [
      { key: 'name', header: 'Customer', primary: true, render: (r) => <div className="min-w-0"><p className="truncate font-medium">{r.name}</p><p className="truncate text-xs text-ink-500">{r.email || '—'}</p></div> },
      { key: 'phone', header: 'Phone' },
      { key: 'totalOrders', header: 'Orders', render: (r) => num(r.totalOrders) },
      { key: 'totalPurchaseAmount', header: 'Total spent', render: (r) => money(r.totalPurchaseAmount) },
      { key: 'dueBalance', header: 'Due', render: (r) => (r.dueBalance > 0 ? <Badge tone="red">{money(r.dueBalance)}</Badge> : <span className="text-ink-400">—</span>) },
    ],
    detail: {
      render: (c) => (
        <div className="space-y-5">
          <div className="grid gap-x-8 sm:grid-cols-2">
            <div><DetailRow label="Phone">{c.phone}</DetailRow><DetailRow label="Email">{c.email}</DetailRow><DetailRow label="Address">{c.address}</DetailRow></div>
            <div><DetailRow label="Orders">{num(c.totalOrders)}</DetailRow><DetailRow label="Total spent">{money(c.totalPurchaseAmount)}</DetailRow><DetailRow label="Balance due">{money(c.dueBalance)}</DetailRow></div>
          </div>
          <div>
            <h3 className="mb-2 text-sm font-semibold">Purchase history</h3>
            {c.purchaseHistory?.length ? (
              <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100 text-sm">
                {c.purchaseHistory.map((s) => (
                  <li key={s._id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <span className="font-medium">{s.invoiceNumber}</span><span className="text-ink-500">{date(s.completedAt || s.createdAt)}</span><span>{money(s.grandTotal)}</span><StatusBadge status={s.status} />
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-500">No purchases yet.</p>}
          </div>
        </div>
      ),
    },
  }), [money, date]);
  return <ResourcePage config={config} />;
}
