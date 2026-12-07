import { Input, Select, Field } from './ui/Form';

export const PROVIDERS = ['bKash', 'Nagad', 'Rocket', 'Upay'];

/** Controlled method/amount/provider/reference inputs. value: {method, amount, provider, reference} */
export default function PaymentFields({ value, onChange, errors = {} }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Method"><Select value={value.method} onChange={set('method')}><option value="cash">Cash</option><option value="card">Card</option><option value="mfs">Mobile banking (bKash, Nagad…)</option></Select></Field>
      <Field label="Amount" required error={errors.amount}><Input type="number" min="0" step="0.01" value={value.amount} onChange={set('amount')} error={errors.amount} /></Field>
      {value.method === 'mfs' && (
        <>
          <Field label="Provider" required error={errors.provider}><Select value={value.provider} onChange={set('provider')} error={errors.provider}><option value="">Select</option>{PROVIDERS.map((p) => <option key={p}>{p}</option>)}</Select></Field>
          <Field label="Transaction ID" required error={errors.reference}><Input value={value.reference} onChange={set('reference')} error={errors.reference} /></Field>
        </>
      )}
      {value.method === 'card' && <Field label="Card reference" className="sm:col-span-2"><Input value={value.reference} onChange={set('reference')} /></Field>}
    </div>
  );
}

export const emptyPayment = (amount = '') => ({ method: 'cash', amount, provider: '', reference: '' });

export function paymentBody(p) {
  return { method: p.method, amount: Number(p.amount), provider: p.method === 'mfs' ? p.provider : undefined, reference: p.reference || undefined };
}

export function validatePayment(p) {
  const e = {};
  if (!(Number(p.amount) > 0)) e.amount = 'Enter an amount';
  if (p.method === 'mfs') { if (!p.provider) e.provider = 'Select a provider'; if (!p.reference.trim()) e.reference = 'Transaction ID is required'; }
  return e;
}
