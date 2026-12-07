import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Download, Upload, SlidersHorizontal, Pencil, Trash2, Eye, Pill, AlertTriangle, PackageX, Tag, FileUp, FolderCog } from 'lucide-react';
import api, { download, parseError, assetUrl } from '../api/client';
import useList from '../hooks/useList';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, StatCard, SearchInput, StatusBadge, Badge, DetailRow, Spinner } from '../components/ui/Display';
import DataTable, { RowActions, IconBtn } from '../components/ui/DataTable';
import { Modal, ConfirmDialog } from '../components/ui/Modal';
import { Field, Input, Textarea, Select, Switch, SubmitButton, applyServerErrors } from '../components/ui/Form';
import { cx, num, stockStatus, toInputDate } from '../utils/format';

const FORMS = ['Tablet', 'Capsule', 'Syrup', 'Suspension', 'Injection', 'Cream', 'Ointment', 'Gel', 'Drops', 'Inhaler', 'Powder', 'Lotion', 'Spray', 'Suppository', 'Patch', 'Other'];

const numField = (label) => z.coerce.number({ message: `${label} must be a number` }).min(0, 'Cannot be negative');
const schema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  genericName: z.string().optional(), brandName: z.string().optional(),
  categoryId: z.string().min(1, 'Choose a category'),
  manufacturer: z.string().optional(), dosageForm: z.string(), strength: z.string().optional(),
  sku: z.string().trim().min(1, 'SKU is required'), barcode: z.string().optional(),
  purchasePrice: numField('Purchase price'), sellingPrice: numField('Selling price'),
  minStockLevel: z.coerce.number().int('Whole number').min(0),
  supplierId: z.string().optional(), prescriptionRequired: z.boolean(), description: z.string().optional(),
  stockQuantity: z.coerce.number().int('Whole number').min(0).optional(),
  batchNumber: z.string().optional(), manufacturingDate: z.string().optional(), expiryDate: z.string().optional(),
}).superRefine((v, ctx) => {
  if (v.sellingPrice < v.purchasePrice) ctx.addIssue({ code: 'custom', path: ['sellingPrice'], message: 'Cannot be lower than purchase price' });
  if (v.stockQuantity > 0) {
    if (!v.batchNumber) ctx.addIssue({ code: 'custom', path: ['batchNumber'], message: 'Required with opening stock' });
    if (!v.expiryDate) ctx.addIssue({ code: 'custom', path: ['expiryDate'], message: 'Required with opening stock' });
  }
});

function MedicineForm({ open, onClose, medicine, categories, suppliers, onSaved }) {
  const toast = useToast();
  const isEdit = !!medicine;
  const form = useForm({ resolver: zodResolver(schema) });
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = form;

  useEffect(() => {
    if (!open) return;
    reset(medicine ? {
      name: medicine.name, genericName: medicine.genericName || '', brandName: medicine.brandName || '', categoryId: medicine.category?._id || '',
      manufacturer: medicine.manufacturer || '', dosageForm: medicine.dosageForm, strength: medicine.strength || '', sku: medicine.sku, barcode: medicine.barcode || '',
      purchasePrice: medicine.purchasePrice, sellingPrice: medicine.sellingPrice, minStockLevel: medicine.minStockLevel, supplierId: medicine.supplier?._id || '',
      prescriptionRequired: !!medicine.prescriptionRequired, description: medicine.description || '', stockQuantity: 0,
    } : {
      name: '', genericName: '', brandName: '', categoryId: '', manufacturer: '', dosageForm: 'Tablet', strength: '', sku: '', barcode: '',
      purchasePrice: '', sellingPrice: '', minStockLevel: 10, supplierId: '', prescriptionRequired: false, description: '',
      stockQuantity: 0, batchNumber: '', manufacturingDate: '', expiryDate: '',
    });
  }, [open, medicine, reset]);

  const onSubmit = async (v) => {
    const body = { ...v };
    if (isEdit) { delete body.stockQuantity; delete body.batchNumber; delete body.manufacturingDate; delete body.expiryDate; }
    try {
      if (isEdit) await api.put(`/medicines/${medicine._id}`, body); else await api.post('/medicines', body);
      toast.success(isEdit ? 'Medicine updated' : 'Medicine added');
      onSaved(); onClose();
    } catch (e) {
      const err = parseError(e);
      applyServerErrors(form, err.fields);
      if (!Object.keys(err.fields).length) toast.error(err.message);
    }
  };

  return (
    <Modal open={open} onClose={onClose} size="lg" title={isEdit ? 'Edit medicine' : 'Add medicine'} subtitle={isEdit ? medicine.medicineId : 'Opening stock creates the first batch automatically.'}
      footer={<><button className="btn-ghost" onClick={onClose} type="button">Cancel</button><SubmitButton form="med-form" loading={isSubmitting}>{isEdit ? 'Save changes' : 'Add medicine'}</SubmitButton></>}>
      <form id="med-form" onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Medicine name" required error={errors.name?.message}><Input error={errors.name} {...register('name')} /></Field>
        <Field label="Category" required error={errors.categoryId?.message}>
          <Select error={errors.categoryId} {...register('categoryId')}><option value="">Select category</option>{categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</Select>
        </Field>
        <Field label="Generic name" error={errors.genericName?.message}><Input {...register('genericName')} /></Field>
        <Field label="Brand name"><Input {...register('brandName')} /></Field>
        <Field label="Manufacturer"><Input {...register('manufacturer')} /></Field>
        <Field label="Supplier"><Select {...register('supplierId')}><option value="">None</option>{suppliers.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}</Select></Field>
        <Field label="Dosage form"><Select {...register('dosageForm')}>{FORMS.map((f) => <option key={f}>{f}</option>)}</Select></Field>
        <Field label="Strength" hint="e.g. 500 mg"><Input {...register('strength')} /></Field>
        <Field label="SKU" required error={errors.sku?.message}><Input error={errors.sku} {...register('sku')} /></Field>
        <Field label="Barcode" error={errors.barcode?.message}><Input {...register('barcode')} /></Field>
        <Field label="Purchase price" required error={errors.purchasePrice?.message}><Input type="number" step="0.01" min="0" inputMode="decimal" error={errors.purchasePrice} {...register('purchasePrice')} /></Field>
        <Field label="Selling price" required error={errors.sellingPrice?.message}><Input type="number" step="0.01" min="0" inputMode="decimal" error={errors.sellingPrice} {...register('sellingPrice')} /></Field>
        <Field label="Low-stock level" error={errors.minStockLevel?.message}><Input type="number" min="0" error={errors.minStockLevel} {...register('minStockLevel')} /></Field>
        <div className="flex items-end pb-2"><Switch label="Prescription required" {...register('prescriptionRequired')} /></div>
        {!isEdit && (
          <fieldset className="grid gap-4 rounded-2xl bg-canvas p-4 sm:col-span-2 sm:grid-cols-2">
            <legend className="px-1 text-xs font-medium uppercase tracking-wide text-ink-500">Opening stock (optional)</legend>
            <Field label="Quantity" error={errors.stockQuantity?.message}><Input type="number" min="0" {...register('stockQuantity')} /></Field>
            <Field label="Batch number" error={errors.batchNumber?.message}><Input error={errors.batchNumber} {...register('batchNumber')} /></Field>
            <Field label="Manufacturing date"><Input type="date" {...register('manufacturingDate')} /></Field>
            <Field label="Expiry date" error={errors.expiryDate?.message}><Input type="date" error={errors.expiryDate} {...register('expiryDate')} /></Field>
          </fieldset>
        )}
        <Field label="Description" className="sm:col-span-2"><Textarea {...register('description')} /></Field>
      </form>
    </Modal>
  );
}

function DetailModal({ id, onClose }) {
  const { money, date } = useSettings();
  const { data, loading } = useFetch(`/medicines/${id}`, {}, { enabled: !!id });
  const m = data;
  return (
    <Modal open={!!id} onClose={onClose} title={m?.name || 'Medicine'} subtitle={m?.medicineId} size="md">
      {loading || !m ? <div className="flex justify-center py-10"><Spinner /></div> : (
        <div className="space-y-5">
          <div className="grid gap-x-8 sm:grid-cols-2">
            <div>
              <DetailRow label="Category">{m.category?.name}</DetailRow><DetailRow label="Generic">{m.genericName}</DetailRow>
              <DetailRow label="Manufacturer">{m.manufacturer}</DetailRow><DetailRow label="Form / strength">{[m.dosageForm, m.strength].filter(Boolean).join(' · ')}</DetailRow>
              <DetailRow label="SKU">{m.sku}</DetailRow><DetailRow label="Barcode">{m.barcode}</DetailRow>
            </div>
            <div>
              <DetailRow label="Purchase price">{money(m.purchasePrice)}</DetailRow><DetailRow label="Selling price">{money(m.sellingPrice)}</DetailRow>
              <DetailRow label="In stock">{num(m.stockQuantity)}</DetailRow><DetailRow label="Status"><StatusBadge status={stockStatus(m)} /></DetailRow>
              <DetailRow label="Supplier">{m.supplier?.name}</DetailRow><DetailRow label="Prescription">{m.prescriptionRequired ? 'Required' : 'Not required'}</DetailRow>
            </div>
          </div>
          {m.description && <p className="rounded-xl bg-canvas p-3 text-sm text-ink-700">{m.description}</p>}
          <div>
            <h3 className="mb-2 text-sm font-semibold">Batches (earliest expiry sells first)</h3>
            {m.batches?.length ? (
              <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100 text-sm">
                {m.batches.map((b) => (
                  <li key={b._id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <span className="font-medium">{b.batchNumber}</span><span>{num(b.quantity)} units</span><span className="text-ink-500">Exp {date(b.expiryDate)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-ink-500">No stock on hand.</p>}
          </div>
        </div>
      )}
    </Modal>
  );
}

function ImportModal({ open, onClose, onDone }) {
  const toast = useToast();
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  useEffect(() => { if (open) { setFile(null); setResult(null); } }, [open]);

  const run = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData(); fd.append('file', file);
      const { data } = await api.post('/medicines/import', fd);
      setResult(data.data); onDone();
      toast.success(data.message);
    } catch (e) { toast.error(parseError(e).message); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Import medicines from CSV" subtitle="Up to 1000 rows. Categories must already exist."
      footer={<><button className="btn-ghost" onClick={onClose}>Close</button>{!result && <button className="btn-dark" disabled={!file || busy} onClick={run}>{busy ? 'Importing…' : 'Import'}</button>}</>}>
      {result ? (
        <div className="space-y-3 text-sm">
          <p><b>{result.created}</b> of {result.total} rows imported.</p>
          {result.failed.length > 0 && (
            <div className="max-h-60 overflow-auto rounded-xl bg-bad-soft p-3 text-red-800">
              <p className="mb-1 font-medium">{result.failed.length} rows were skipped:</p>
              <ul className="space-y-1 text-xs">{result.failed.map((f) => <li key={f.line}>Line {f.line} {f.name && `(${f.name})`}: {f.error}</li>)}</ul>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <button type="button" className="btn-ghost btn-sm" onClick={() => download('/medicines/import-template', {}, 'medicine-import-template.csv').catch((e) => toast.error(parseError(e).message))}><Download className="h-4 w-4" />Download template</button>
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-ink-200 p-8 text-center text-sm text-ink-500 transition hover:border-teal-600 hover:bg-teal-50">
            <FileUp className="h-8 w-8 text-teal-800" />{file ? <b className="text-ink">{file.name}</b> : 'Choose a .csv file'}
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </label>
        </div>
      )}
    </Modal>
  );
}

function CategoriesModal({ open, onClose, categories, onChanged }) {
  const toast = useToast();
  const { can } = useAuth();
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(null);
  useEffect(() => { if (!open) { setEditing(null); setName(''); setDescription(''); } }, [open]);

  const save = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) return toast.error('Category name must be at least 2 characters');
    setBusy(true);
    try {
      const body = { name: name.trim(), description: description.trim() };
      if (editing) await api.put(`/categories/${editing._id}`, body); else await api.post('/categories', body);
      toast.success(editing ? 'Category updated' : 'Category added');
      setEditing(null); setName(''); setDescription(''); onChanged();
    } catch (err) { toast.error(parseError(err).message); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true);
    try { await api.delete(`/categories/${del._id}`); toast.success('Category deleted'); setDel(null); onChanged(); }
    catch (err) { toast.error(parseError(err).message); setDel(null); } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Manage categories" size="md">
      {can('categories:write') && (
        <form onSubmit={save} className="mb-5 grid gap-3 rounded-2xl bg-canvas p-4 sm:grid-cols-[1fr_1fr_auto]">
          <Input placeholder="Category name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Category name" />
          <Input placeholder="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} aria-label="Description" />
          <div className="flex gap-2"><button className="btn-dark" disabled={busy}>{editing ? 'Update' : 'Add'}</button>{editing && <button type="button" className="btn-ghost" onClick={() => { setEditing(null); setName(''); setDescription(''); }}>Cancel</button>}</div>
        </form>
      )}
      <ul className="divide-y divide-ink-100">
        {categories.map((c) => (
          <li key={c._id} className="flex items-center justify-between gap-3 py-2.5">
            <div className="min-w-0"><p className="truncate font-medium">{c.name}</p><p className="text-xs text-ink-500">{c.products} products · {num(c.units)} units</p></div>
            <RowActions>
              {can('categories:write') && <IconBtn icon={Pencil} label="Edit" onClick={() => { setEditing(c); setName(c.name); setDescription(c.description || ''); }} />}
              {can('categories:delete') && <IconBtn icon={Trash2} label="Delete" tone="danger" onClick={() => setDel(c)} />}
            </RowActions>
          </li>
        ))}
        {!categories.length && <li className="py-6 text-center text-sm text-ink-500">No categories yet.</li>}
      </ul>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} loading={busy} danger title="Delete category?" message={`"${del?.name}" will be removed. Categories that still have medicines cannot be deleted.`} confirmText="Delete" />
    </Modal>
  );
}

export default function Products() {
  const { can } = useAuth();
  const { money } = useSettings();
  const toast = useToast();
  const [sp] = useSearchParams();
  const list = useList('/medicines', { search: '', category: sp.get('category') || '', stock: sp.get('stock') || '', manufacturer: '', prescription: '', sort: '-createdAt' });
  const { data: categories, reload: reloadCats } = useFetch('/categories', {});
  const { data: summary, reload: reloadSummary } = useFetch('/medicines/summary', {});
  const { data: manufacturers } = useFetch('/medicines/manufacturers', {});
  const { data: suppliers } = useFetch('/suppliers', { limit: 100 }, { enabled: can('suppliers:read') });
  const [showFilters, setShowFilters] = useState(!!(sp.get('stock') || sp.get('category')));
  const [form, setForm] = useState({ open: false, medicine: null });
  const [detail, setDetail] = useState(null);
  const [del, setDel] = useState(null);
  const [delBusy, setDelBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [catsOpen, setCatsOpen] = useState(false);
  const cats = categories || [];

  const refresh = () => { list.reload(); reloadSummary(); reloadCats(); };
  const exportCsv = () => download('/medicines/export', { ...Object.fromEntries(Object.entries(list.filters).filter(([, v]) => v)) }, 'medicines.csv').catch((e) => toast.error(parseError(e).message));
  const confirmDelete = async () => {
    setDelBusy(true);
    try { await api.delete(`/medicines/${del._id}`); toast.success('Medicine deleted'); setDel(null); refresh(); }
    catch (e) { toast.error(parseError(e).message); } finally { setDelBusy(false); }
  };

  const columns = useMemo(() => [
    {
      key: 'name', header: 'Medicine', primary: true,
      render: (m) => (
        <div className="flex min-w-0 items-center gap-3">
          {m.image ? <img src={assetUrl(m.image)} alt="" className="h-10 w-10 rounded-xl object-cover" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><Pill className="h-5 w-5" /></span>}
          <div className="min-w-0"><p className="truncate font-medium">{m.name}</p><p className="truncate text-xs text-ink-500">{m.medicineId}{m.strength ? ` · ${m.strength}` : ''}</p></div>
        </div>
      ),
    },
    { key: 'category', header: 'Category', render: (m) => m.category?.name || '—' },
    { key: 'sellingPrice', header: 'Price', render: (m) => money(m.sellingPrice) },
    { key: 'stockQuantity', header: 'Stock', render: (m) => num(m.stockQuantity) },
    { key: 'status', header: 'Status', render: (m) => <StatusBadge status={stockStatus(m)} /> },
    {
      key: 'actions', header: '', align: 'right',
      render: (m) => (
        <RowActions>
          <IconBtn icon={Eye} label="View" onClick={() => setDetail(m._id)} />
          {can('medicines:write') && <IconBtn icon={Pencil} label="Edit" onClick={() => setForm({ open: true, medicine: m })} />}
          {can('medicines:delete') && <IconBtn icon={Trash2} label="Delete" tone="danger" onClick={() => setDel(m)} />}
        </RowActions>
      ),
    },
  ], [money, can]);

  const sortOpts = [['-createdAt', 'Newest first'], ['name', 'Name A–Z'], ['-name', 'Name Z–A'], ['sellingPrice', 'Price low–high'], ['-sellingPrice', 'Price high–low'], ['stockQuantity', 'Stock low–high'], ['-stockQuantity', 'Stock high–low']];

  return (
    <div className="space-y-5">
      <PageHeader title="Products" subtitle="Manage your medicine catalogue and stock levels." actions={
        <>
          {can('categories:read') && <button className="btn-ghost" onClick={() => setCatsOpen(true)}><FolderCog className="h-4 w-4" />Categories</button>}
          {can('medicines:import') && <button className="btn-ghost" onClick={() => setImportOpen(true)}><Upload className="h-4 w-4" />Import</button>}
          {can('medicines:export') && <button className="btn-ghost" onClick={exportCsv}><Download className="h-4 w-4" />Export</button>}
          {can('medicines:write') && <button className="btn-primary" onClick={() => setForm({ open: true, medicine: null })}><Plus className="h-4 w-4" />Add medicine</button>}
        </>
      } />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard icon={Pill} label="Total medicines" value={num(summary?.total)} loading={!summary} />
        <StatCard icon={AlertTriangle} tone="yellow" label="Low stock" value={num(summary?.lowStock)} loading={!summary} onClick={() => list.patchFilters({ stock: 'low' })} />
        <StatCard icon={PackageX} tone="red" label="Out of stock" value={num(summary?.outOfStock)} loading={!summary} onClick={() => list.patchFilters({ stock: 'out' })} />
      </div>

      {cats.length > 0 && (
        <div className="-mx-3 flex gap-3 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
          {cats.map((c, i) => {
            const active = list.filters.category === c._id;
            return (
              <button key={c._id} onClick={() => list.setFilter('category', active ? '' : c._id)} aria-pressed={active}
                className={cx('flex min-w-[170px] shrink-0 items-center gap-3 rounded-2xl p-3.5 text-left shadow-soft transition hover:-translate-y-0.5', active || (!list.filters.category && i === 0 && false) ? 'bg-teal-900 text-white' : 'bg-white')}>
                <span className={cx('flex h-10 w-10 items-center justify-center rounded-full', active ? 'bg-lime text-teal-900' : 'bg-teal-50 text-teal-900')}><Tag className="h-[18px] w-[18px]" /></span>
                <span className="min-w-0"><span className="block truncate text-sm font-medium">{c.name}</span><span className={cx('text-xs', active ? 'text-teal-100/70' : 'text-ink-500')}>{c.products} products</span></span>
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput className="flex-1" value={list.filters.search} onChange={(v) => list.setFilter('search', v)} placeholder="Search name, generic, SKU or barcode…" />
        <div className="flex items-center gap-2">
          <select className="btn-ghost h-[42px] rounded-full" value={list.filters.sort} onChange={(e) => list.setFilter('sort', e.target.value)} aria-label="Sort by">{sortOpts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <button className={cx('btn-ghost', showFilters && '!bg-teal-900 !text-white')} onClick={() => setShowFilters((s) => !s)} aria-expanded={showFilters}><SlidersHorizontal className="h-4 w-4" />Filters</button>
        </div>
      </div>

      {showFilters && (
        <div className="card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Stock status"><Select value={list.filters.stock} onChange={(e) => list.setFilter('stock', e.target.value)}><option value="">All</option><option value="in">In stock</option><option value="low">Low stock</option><option value="out">Out of stock</option><option value="expiring">Expiring soon</option><option value="expired">Expired</option></Select></Field>
          <Field label="Category"><Select value={list.filters.category} onChange={(e) => list.setFilter('category', e.target.value)}><option value="">All</option>{cats.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</Select></Field>
          <Field label="Manufacturer"><Select value={list.filters.manufacturer} onChange={(e) => list.setFilter('manufacturer', e.target.value)}><option value="">All</option>{(manufacturers || []).map((m) => <option key={m}>{m}</option>)}</Select></Field>
          <Field label="Prescription"><Select value={list.filters.prescription} onChange={(e) => list.setFilter('prescription', e.target.value)}><option value="">All</option><option value="true">Required</option><option value="false">Not required</option></Select></Field>
          <div className="sm:col-span-2 lg:col-span-4"><button className="text-xs font-medium text-teal-800 hover:underline" onClick={() => list.patchFilters({ stock: '', category: '', manufacturer: '', prescription: '', search: '' })}>Clear all filters</button></div>
        </div>
      )}

      <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload} onRowClick={(m) => setDetail(m._id)}
        pagination={{ page: list.page, totalPages: list.meta.totalPages, total: list.meta.total, pageSize: list.pageSize, setPage: list.setPage, setPageSize: list.setPageSize }} />

      <MedicineForm open={form.open} medicine={form.medicine} categories={cats} suppliers={suppliers || []} onClose={() => setForm({ open: false, medicine: null })} onSaved={refresh} />
      <DetailModal id={detail} onClose={() => setDetail(null)} />
      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} onDone={refresh} />
      <CategoriesModal open={catsOpen} onClose={() => setCatsOpen(false)} categories={cats} onChanged={refresh} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={confirmDelete} loading={delBusy} danger title="Delete medicine?" message={`"${del?.name}" will be removed from the catalogue. Past sales and stock history are kept.`} confirmText="Delete" />
    </div>
  );
}
