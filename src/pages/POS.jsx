import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2, ShoppingCart, UserRound, X, Printer, CheckCircle2, Pill, Clock, ScanLine, Loader2 } from 'lucide-react';
import api, { openPdf, parseError } from '../api/client';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { SearchInput, Skeleton, EmptyState, Badge } from '../components/ui/Display';
import { Modal } from '../components/ui/Modal';
import { Input, Select } from '../components/ui/Form';
import { cx, newKey, num } from '../utils/format';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const PROVIDERS = ['bKash', 'Nagad', 'Rocket', 'Upay'];

function CustomerPicker({ value, onChange }) {
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [nc, setNc] = useState({ name: '', phone: '' });
  const toast = useToast();
  const { can } = useAuth();
  const box = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => api.get('/customers', { params: { search: q, limit: 6 } }).then((r) => setItems(r.data.data)).catch(() => setItems([])), 250);
    return () => clearTimeout(t);
  }, [q, open]);
  useEffect(() => {
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const createCustomer = async (e) => {
    e.preventDefault();
    try { const { data } = await api.post('/customers', nc); onChange(data.data); setAdding(false); setNc({ name: '', phone: '' }); setOpen(false); }
    catch (er) { toast.error(parseError(er).message); }
  };
  if (value) return (
    <div className="flex items-center justify-between rounded-xl bg-teal-50 px-3 py-2 text-sm">
      <span className="flex min-w-0 items-center gap-2"><UserRound className="h-4 w-4 shrink-0 text-teal-800" /><span className="truncate font-medium">{value.name}</span><span className="text-xs text-ink-500">{value.phone}</span></span>
      <button onClick={() => onChange(null)} className="rounded-full p-1 text-ink-500 hover:text-ink" aria-label="Remove customer"><X className="h-4 w-4" /></button>
    </div>
  );
  return (
    <div className="relative" ref={box}>
      <input className="input" placeholder="Walk-in customer — search to attach…" value={q} onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }} aria-label="Search customer" />
      {open && (
        <div className="absolute z-30 mt-1 w-full rounded-2xl border border-ink-100 bg-white p-1 shadow-lift">
          {items.map((c) => <button key={c._id} type="button" className="flex w-full justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-teal-50" onClick={() => { onChange(c); setOpen(false); setQ(''); }}><span>{c.name}</span><span className="text-ink-400">{c.phone}</span></button>)}
          {!items.length && <p className="px-3 py-2 text-sm text-ink-400">No customers found</p>}
          {can('customers:write') && !adding && <button type="button" className="w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-teal-800 hover:bg-teal-50" onClick={() => setAdding(true)}>+ New customer</button>}
          {adding && (
            <form onSubmit={createCustomer} className="space-y-2 p-2">
              <Input placeholder="Name" value={nc.name} onChange={(e) => setNc({ ...nc, name: e.target.value })} required minLength={2} />
              <Input placeholder="Phone" value={nc.phone} onChange={(e) => setNc({ ...nc, phone: e.target.value })} required minLength={6} />
              <button className="btn-dark btn-sm w-full">Save & attach</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

export default function POS() {
  const { money, settings } = useSettings();
  const { can } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [products, setProducts] = useState([]);
  const [loadingP, setLoadingP] = useState(true);
  const { data: cats } = useFetch('/categories', {});
  const [cart, setCart] = useState([]); // {medicine, quantity}
  const [customer, setCustomer] = useState(null);
  const [discount, setDiscount] = useState({ type: 'none', value: '' });
  const [payments, setPayments] = useState([]);
  const [rx, setRx] = useState(false);
  const [notes, setNotes] = useState('');
  const [quote, setQuote] = useState(null);
  const [quoteErr, setQuoteErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const keyRef = useRef(newKey());

  // product grid (server-side search; only sellable stock)
  useEffect(() => {
    setLoadingP(true);
    const t = setTimeout(async () => {
      try {
        const { data } = await api.get('/medicines', { params: { search: search || undefined, category: category || undefined, limit: 40, sort: 'name' } });
        setProducts(data.data);
      } catch (e) { toast.error(parseError(e).message); } finally { setLoadingP(false); }
    }, 200);
    return () => clearTimeout(t);
  }, [search, category]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = useCallback((m) => {
    if (m.stockQuantity <= 0) return toast.error(`${m.name} is out of stock`);
    setCart((c) => {
      const i = c.findIndex((l) => l.medicine._id === m._id);
      if (i === -1) return [...c, { medicine: m, quantity: 1 }];
      if (c[i].quantity >= m.stockQuantity) { toast.error(`Only ${m.stockQuantity} of ${m.name} in stock`); return c; }
      return c.map((l, j) => (j === i ? { ...l, quantity: l.quantity + 1 } : l));
    });
  }, [toast]);
  const setQty = (id, q) => setCart((c) => c.map((l) => (l.medicine._id === id ? { ...l, quantity: Math.max(1, Math.min(l.medicine.stockQuantity, Number(q) || 1)) } : l)));
  const remove = (id) => setCart((c) => c.filter((l) => l.medicine._id !== id));

  // Enter in search with an exact barcode/SKU match adds straight to the cart (barcode scanners type + Enter)
  const onScan = (e) => {
    if (e.key !== 'Enter' || !search) return;
    const hit = products.find((m) => m.barcode === search || m.sku === search.toUpperCase());
    if (hit) { add(hit); setSearch(''); }
  };

  // authoritative totals come from the server
  const discountBody = useMemo(() => (discount.type === 'none' || discount.value === '' ? { type: 'none', value: 0 } : { type: discount.type, value: Number(discount.value) }), [discount]);
  useEffect(() => {
    if (!cart.length) { setQuote(null); setQuoteErr(''); return undefined; }
    const t = setTimeout(async () => {
      try {
        const { data } = await api.post('/sales/quote', { items: cart.map((l) => ({ medicineId: l.medicine._id, quantity: l.quantity })), discount: discountBody });
        setQuote(data.data); setQuoteErr('');
      } catch (e) { setQuote(null); setQuoteErr(parseError(e).message); }
    }, 250);
    return () => clearTimeout(t);
  }, [cart, discountBody]);

  const total = quote?.grandTotal || 0;
  const paid = round2(payments.reduce((s, p) => s + (Number(p.amount) || 0), 0));
  const due = round2(Math.max(total - paid, 0));
  const change = round2(Math.max(paid - total, 0));
  const itemCount = cart.reduce((s, l) => s + l.quantity, 0);

  const addPayment = (method = 'cash', amount = '') => setPayments((p) => [...p, { id: newKey(), method, amount, provider: '', reference: '' }]);
  const patchPay = (id, patch) => setPayments((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  const reset = () => { setCart([]); setCustomer(null); setDiscount({ type: 'none', value: '' }); setPayments([]); setRx(false); setNotes(''); setQuote(null); keyRef.current = newKey(); setCartOpen(false); };

  const submit = async (asOrder) => {
    if (!cart.length || !quote) return;
    if (quote.requiresPrescription && !rx) return toast.error('Confirm the prescription has been verified');
    if (!asOrder) {
      for (const p of payments) {
        if (!(Number(p.amount) > 0)) return toast.error('Enter an amount for every payment line');
        if (p.method === 'mfs' && (!p.provider || !p.reference.trim())) return toast.error('Mobile payments need a provider and transaction ID');
      }
      if (paid < total && !customer) return toast.error('Attach a customer to sell on credit (partial payment)');
    }
    setBusy(true);
    try {
      const body = {
        items: cart.map((l) => ({ medicineId: l.medicine._id, quantity: l.quantity })), customerId: customer?._id, discount: discountBody,
        prescriptionVerified: rx, notes: notes || undefined, idempotencyKey: keyRef.current,
      };
      if (!asOrder) body.payments = payments.map(({ id, ...p }) => ({ ...p, amount: Number(p.amount), provider: p.method === 'mfs' ? p.provider : undefined, reference: p.reference || undefined }));
      const { data } = await api.post(asOrder ? '/orders' : '/sales', body);
      setDone({ sale: data.data, order: asOrder });
      reset();
      setProducts((ps) => ps); // keep grid; refresh stock below
      api.get('/medicines', { params: { search: search || undefined, category: category || undefined, limit: 40, sort: 'name' } }).then((r) => setProducts(r.data.data)).catch(() => {});
    } catch (e) { toast.error(parseError(e).message); } finally { setBusy(false); }
  };

  const cartPanel = (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between border-b border-ink-100 py-3 pl-4 pr-14 lg:pr-4">
        <h2 className="flex items-center gap-2 font-semibold"><ShoppingCart className="h-[18px] w-[18px]" />Current sale {itemCount > 0 && <Badge tone="lime">{itemCount} items</Badge>}</h2>
        {cart.length > 0 && <button className="text-xs font-medium text-bad hover:underline" onClick={reset}>Clear</button>}
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        <CustomerPicker value={customer} onChange={setCustomer} />
        {!cart.length ? <EmptyState icon={ScanLine} title="Cart is empty" message="Tap a medicine or scan a barcode to add it." /> : (
          <ul className="space-y-3">
            {cart.map((l) => (
              <li key={l.medicine._id} className="flex items-center gap-3">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{l.medicine.name} {l.medicine.strength}</p><p className="text-xs text-ink-500">{money(l.medicine.sellingPrice)} each</p></div>
                <div className="flex items-center rounded-full bg-ink-100">
                  <button className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-teal-100" onClick={() => setQty(l.medicine._id, l.quantity - 1)} aria-label="Decrease"><Minus className="h-3.5 w-3.5" /></button>
                  <input value={l.quantity} onChange={(e) => setQty(l.medicine._id, e.target.value)} className="w-9 bg-transparent text-center text-sm font-medium outline-none" inputMode="numeric" aria-label="Quantity" />
                  <button className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-teal-100" onClick={() => setQty(l.medicine._id, l.quantity + 1)} aria-label="Increase"><Plus className="h-3.5 w-3.5" /></button>
                </div>
                <button className="rounded-full p-1.5 text-ink-400 hover:bg-bad-soft hover:text-bad" onClick={() => remove(l.medicine._id)} aria-label="Remove"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}

        {cart.length > 0 && (
          <>
            <div className="grid grid-cols-[1fr_1fr] gap-2">
              <Select value={discount.type} onChange={(e) => setDiscount({ type: e.target.value, value: '' })} aria-label="Discount type"><option value="none">No discount</option><option value="percent">Discount %</option><option value="fixed">Discount {settings.currencySymbol}</option></Select>
              <Input type="number" min="0" step="0.01" placeholder="Value" disabled={discount.type === 'none'} value={discount.value} onChange={(e) => setDiscount({ ...discount, value: e.target.value })} aria-label="Discount value" />
            </div>
            {quote?.requiresPrescription && (
              <label className="flex items-start gap-2 rounded-xl bg-warn-soft p-3 text-sm text-yellow-800"><input type="checkbox" checked={rx} onChange={(e) => setRx(e.target.checked)} className="mt-0.5 h-4 w-4 accent-teal-900" />A prescription is required for an item in this cart. I have verified it.</label>
            )}
            <div className="space-y-2">
              <div className="flex items-center justify-between"><p className="text-sm font-medium">Payment</p>
                <div className="flex gap-1">{['cash', 'card', 'mfs'].map((m) => <button key={m} className="rounded-full bg-ink-100 px-2.5 py-1 text-[11px] font-medium uppercase hover:bg-teal-100" onClick={() => addPayment(m, due || '')}>+ {m}</button>)}</div>
              </div>
              {payments.map((p) => (
                <div key={p.id} className="space-y-2 rounded-xl bg-canvas p-2.5">
                  <div className="flex items-center gap-2">
                    <span className="w-12 text-xs font-semibold uppercase text-teal-800">{p.method}</span>
                    <Input type="number" min="0" step="0.01" value={p.amount} onChange={(e) => patchPay(p.id, { amount: e.target.value })} placeholder="Amount" aria-label="Payment amount" />
                    <button className="rounded-full p-1.5 text-ink-400 hover:text-bad" onClick={() => setPayments((x) => x.filter((y) => y.id !== p.id))} aria-label="Remove payment"><X className="h-4 w-4" /></button>
                  </div>
                  {p.method === 'mfs' && (
                    <div className="grid grid-cols-2 gap-2">
                      <Select value={p.provider} onChange={(e) => patchPay(p.id, { provider: e.target.value })} aria-label="Provider"><option value="">Provider</option>{PROVIDERS.map((x) => <option key={x}>{x}</option>)}</Select>
                      <Input placeholder="Transaction ID" value={p.reference} onChange={(e) => patchPay(p.id, { reference: e.target.value })} aria-label="Transaction ID" />
                    </div>
                  )}
                  {p.method === 'card' && <Input placeholder="Card reference (optional)" value={p.reference} onChange={(e) => patchPay(p.id, { reference: e.target.value })} aria-label="Card reference" />}
                </div>
              ))}
            </div>
            <Input placeholder="Note (optional)" value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="Note" />
          </>
        )}
      </div>

      <div className="space-y-2 border-t border-ink-100 bg-white p-4">
        {quoteErr && <p className="rounded-xl bg-bad-soft px-3 py-2 text-xs text-red-700" role="alert">{quoteErr}</p>}
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between"><dt className="text-ink-500">Subtotal</dt><dd>{money(quote?.subtotal)}</dd></div>
          {quote?.discountAmount > 0 && <div className="flex justify-between"><dt className="text-ink-500">Discount</dt><dd className="text-green-700">-{money(quote.discountAmount)}</dd></div>}
          {quote?.taxAmount > 0 && <div className="flex justify-between"><dt className="text-ink-500">{settings.tax?.name || 'Tax'} ({quote.taxRate}%)</dt><dd>{money(quote.taxAmount)}</dd></div>}
          <div className="flex justify-between pt-1 text-lg font-semibold"><dt>Total</dt><dd>{money(total)}</dd></div>
          {payments.length > 0 && <div className="flex justify-between text-xs"><dt className="text-ink-500">{change > 0 ? 'Change' : 'Balance due'}</dt><dd className={cx('font-medium', change > 0 ? 'text-green-700' : due > 0 ? 'text-bad' : '')}>{money(change > 0 ? change : due)}</dd></div>}
        </dl>
        <div className="grid grid-cols-[auto_1fr] gap-2">
          {can('orders:write') && <button className="btn-ghost" disabled={!quote || busy} onClick={() => submit(true)} title="Hold as a pending order (stock is reserved)"><Clock className="h-4 w-4" />Hold</button>}
          <button className="btn-primary h-12 text-base" disabled={!quote || busy || (payments.length === 0 && total > 0 && !customer)} onClick={() => submit(false)}>{busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null}Complete sale</button>
        </div>
        {payments.length === 0 && total > 0 && <p className="text-center text-[11px] text-ink-400">Add a payment to complete the sale{customer ? ' (or leave unpaid on credit)' : ''}.</p>}
      </div>
    </div>
  );

  return (
    <div className="lg:grid lg:grid-cols-[1fr_400px] lg:gap-5">
      <section className="min-w-0 space-y-4 pb-24 lg:pb-0">
        <div><h1 className="text-xl font-semibold sm:text-2xl">Point of sale</h1><p className="text-sm text-ink-500">Tap to add. Prices and totals are calculated on the server.</p></div>
        <div onKeyDown={onScan}><SearchInput value={search} onChange={setSearch} placeholder="Search or scan barcode (press Enter)…" /></div>
        <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
          {[{ _id: '', name: 'All' }, ...(cats || [])].map((c) => (
            <button key={c._id} onClick={() => setCategory(c._id)} className={cx('shrink-0 rounded-full px-4 py-2 text-sm font-medium transition', category === c._id ? 'bg-teal-900 text-white' : 'bg-white text-ink-700 shadow-soft hover:bg-teal-50')}>{c.name}</button>
          ))}
        </div>
        {loadingP && !products.length ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-32" />)}</div>
        ) : !products.length ? <div className="card"><EmptyState title="No medicines found" message="Try a different search or category." /></div> : (
          <div className={cx('grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4', loadingP && 'opacity-60')}>
            {products.map((m) => {
              const out = m.stockQuantity <= 0;
              const low = !out && m.stockQuantity <= m.minStockLevel;
              const inCart = cart.find((l) => l.medicine._id === m._id);
              return (
                <button key={m._id} disabled={out} onClick={() => add(m)} className={cx('card flex flex-col items-start gap-2 p-3.5 text-left transition', out ? 'opacity-50' : 'hover:-translate-y-0.5 hover:shadow-lift', inCart && 'ring-2 ring-teal-700')}>
                  <div className="flex w-full items-start justify-between"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><Pill className="h-[18px] w-[18px]" /></span>{m.prescriptionRequired && <Badge tone="yellow">Rx</Badge>}</div>
                  <p className="line-clamp-2 text-sm font-medium leading-snug">{m.name} {m.strength}</p>
                  <div className="mt-auto flex w-full items-end justify-between"><b>{money(m.sellingPrice)}</b><span className={cx('text-[11px]', out ? 'text-bad' : low ? 'text-warn' : 'text-ink-400')}>{out ? 'Out of stock' : `${num(m.stockQuantity)} left`}</span></div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* desktop cart */}
      <aside className="card sticky top-4 hidden h-[calc(100dvh-7rem)] overflow-hidden p-0 lg:block">{cartPanel}</aside>

      {/* mobile cart: sticky bar + sheet (portaled: a transformed ancestor would break position:fixed) */}
      {createPortal(<>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ink-100 bg-white p-3 shadow-lift lg:hidden">
        <button className="btn-dark w-full justify-between" onClick={() => setCartOpen(true)}><span className="flex items-center gap-2"><ShoppingCart className="h-4 w-4" />{itemCount} items</span><span>{money(total)}</span></button>
      </div>
      {cartOpen && (
        <div className="fixed inset-0 z-40 flex items-end lg:hidden" role="dialog" aria-modal="true" aria-label="Cart">
          <div className="absolute inset-0 bg-teal-950/50" onClick={() => setCartOpen(false)} />
          <div className="relative h-[90dvh] w-full animate-pop overflow-hidden rounded-t-3xl bg-white">
            <button className="absolute right-3 top-3 z-10 rounded-full p-2 hover:bg-ink-100" onClick={() => setCartOpen(false)} aria-label="Close cart"><X className="h-5 w-5" /></button>
            {cartPanel}
          </div>
        </div>
      )}
      </>, document.body)}

      <Modal open={!!done} onClose={() => setDone(null)} size="sm" title={done?.order ? 'Order placed' : 'Sale completed'}
        footer={<><button className="btn-ghost" onClick={() => setDone(null)}>New sale</button><button className="btn-dark" onClick={() => openPdf(`/sales/${done.sale._id}/invoice.pdf`).catch((e) => toast.error(parseError(e).message))}><Printer className="h-4 w-4" />Print invoice</button></>}>
        {done && (
          <div className="space-y-3 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-ok-soft text-ok"><CheckCircle2 className="h-7 w-7" /></span>
            <p className="text-lg font-semibold">{done.sale.invoiceNumber}</p>
            <p className="text-2xl font-semibold">{money(done.sale.grandTotal)}</p>
            {done.sale.changeGiven > 0 && <p className="text-sm text-ink-500">Change to return: <b>{money(done.sale.changeGiven)}</b></p>}
            {done.sale.paymentStatus !== 'paid' && !done.order && <p className="text-sm text-warn">Balance due: {money(done.sale.grandTotal - done.sale.amountPaid)}</p>}
            <Link to={done.order ? '/orders' : '/sales'} className="text-sm font-medium text-teal-800 hover:underline" onClick={() => setDone(null)}>View in {done.order ? 'orders' : 'sales'}</Link>
          </div>
        )}
      </Modal>
    </div>
  );
}
