import { useMemo } from 'react';
import { z } from 'zod';
import ResourcePage from '../components/ui/ResourcePage';
import { Badge, StatCard } from '../components/ui/Display';
import useFetch from '../hooks/useFetch';
import { useSettings } from '../context/SettingsContext';
import { Wallet, CalendarDays } from 'lucide-react';
import { toInputDate } from '../utils/format';

const CATS = ['Rent', 'Utilities', 'Salaries', 'Transport', 'Maintenance', 'Marketing', 'Licenses & Fees', 'Supplies', 'Insurance', 'Miscellaneous'];
const schema = z.object({
  title: z.string().trim().min(2, 'Enter a title'), category: z.string().min(1), amount: z.coerce.number({ message: 'Enter an amount' }).gt(0, 'Must be greater than zero'),
  date: z.string().min(1, 'Choose a date'), paymentMethod: z.string(), description: z.string().optional(),
});

export default function Expenses() {
  const { money, date } = useSettings();
  const { data: summary, reload } = useFetch('/expenses/summary', {});
  const config = useMemo(() => ({
    title: 'Expenses', subtitle: 'Operating costs that feed the profit & loss report.', noun: 'Expense', endpoint: '/expenses', perm: 'expenses',
    searchPlaceholder: 'Search expenses…', schema, onChange: reload,
    defaults: { title: '', category: 'Miscellaneous', amount: '', date: toInputDate(new Date()), paymentMethod: 'cash', description: '' },
    toForm: (r) => ({ title: r.title, category: r.category, amount: r.amount, date: toInputDate(r.date), paymentMethod: r.paymentMethod, description: r.description || '' }),
    fields: [
      { name: 'title', label: 'Title', required: true, full: true }, { name: 'category', label: 'Category', type: 'select', options: CATS },
      { name: 'amount', label: 'Amount', required: true, type: 'number', step: '0.01', min: '0', inputMode: 'decimal' },
      { name: 'date', label: 'Date', required: true, type: 'date' }, { name: 'paymentMethod', label: 'Paid with', type: 'select', options: ['cash', 'card', 'mfs', 'bank'] },
      { name: 'description', label: 'Notes', type: 'textarea', full: true },
    ],
    filters: [{ key: 'category', label: 'Category', options: [['', 'All categories'], ...CATS.map((c) => [c, c])] }],
    initialFilters: { category: '' },
    top: () => (
      <div className="grid gap-3 sm:grid-cols-2">
        <StatCard icon={Wallet} tone="red" label={`Total expenses ${summary?.year || ''}`} value={money(summary?.yearTotal)} loading={!summary} />
        <StatCard icon={CalendarDays} tone="yellow" label="This month" value={money(summary?.months?.[new Date().getMonth()]?.total)} loading={!summary} />
      </div>
    ),
    columns: () => [
      { key: 'title', header: 'Expense', primary: true, render: (r) => <div className="min-w-0"><p className="truncate font-medium">{r.title}</p><p className="truncate text-xs text-ink-500">{r.description || '—'}</p></div> },
      { key: 'category', header: 'Category', render: (r) => <Badge tone="teal">{r.category}</Badge> },
      { key: 'date', header: 'Date', render: (r) => date(r.date) },
      { key: 'paymentMethod', header: 'Method', render: (r) => <span className="uppercase">{r.paymentMethod}</span> },
      { key: 'amount', header: 'Amount', render: (r) => <b>{money(r.amount)}</b> },
    ],
  }), [money, date, summary, reload]);
  return <ResourcePage config={config} />;
}
