import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Pencil, Trash2, Eye } from 'lucide-react';
import api, { parseError } from '../../api/client';
import useList from '../../hooks/useList';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { PageHeader, SearchInput, Spinner } from './Display';
import DataTable, { RowActions, IconBtn } from './DataTable';
import { Modal, ConfirmDialog } from './Modal';
import { Field, Input, Textarea, Select, SubmitButton, applyServerErrors } from './Form';

/**
 * Generic list + create/edit/delete page for simple resources (customers, suppliers, expenses).
 * config: { title, subtitle, noun, endpoint, perm, schema, fields, defaults, toForm?(row), toBody?(values),
 *           columns(ctx), searchPlaceholder, filters?: [{key,label,options:[[v,l]]}], header?(ctx), detail?: { render(data), load: true }, sort }
 */
export default function ResourcePage({ config }) {
  const { can } = useAuth();
  const toast = useToast();
  const c = config;
  const list = useList(c.endpoint, { search: '', ...(c.initialFilters || {}) });
  const [editing, setEditing] = useState(null); // null | {} (new) | row
  const [del, setDel] = useState(null);
  const [delBusy, setDelBusy] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [detail, setDetail] = useState(null);

  const canWrite = can(`${c.perm}:write`);
  const canDelete = can(`${c.perm}:delete`);

  useEffect(() => {
    if (!detailId) { setDetail(null); return undefined; }
    let alive = true;
    api.get(`${c.endpoint}/${detailId}`).then((r) => alive && setDetail(r.data.data)).catch((e) => { toast.error(parseError(e).message); setDetailId(null); });
    return () => { alive = false; };
  }, [detailId]); // eslint-disable-line react-hooks/exhaustive-deps

  const form = useForm({ resolver: zodResolver(c.schema), defaultValues: c.defaults });
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = form;
  useEffect(() => {
    if (editing === null) return;
    reset(editing._id ? (c.toForm ? c.toForm(editing) : { ...c.defaults, ...Object.fromEntries(Object.keys(c.defaults).map((k) => [k, editing[k] ?? c.defaults[k]])) }) : c.defaults);
  }, [editing]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = async (v) => {
    const body = c.toBody ? c.toBody(v) : v;
    try {
      if (editing._id) await api.put(`${c.endpoint}/${editing._id}`, body); else await api.post(c.endpoint, body);
      toast.success(`${c.noun} ${editing._id ? 'updated' : 'added'}`);
      setEditing(null); list.reload(); c.onChange?.();
    } catch (e) {
      const err = parseError(e);
      applyServerErrors(form, err.fields);
      if (!Object.keys(err.fields).length) toast.error(err.message);
    }
  };
  const confirmDelete = async () => {
    setDelBusy(true);
    try { await api.delete(`${c.endpoint}/${del._id}`); toast.success(`${c.noun} deleted`); setDel(null); list.reload(); c.onChange?.(); }
    catch (e) { toast.error(parseError(e).message); } finally { setDelBusy(false); }
  };

  const columns = useMemo(() => [
    ...c.columns({ can }),
    {
      key: 'actions', header: '', align: 'right',
      render: (r) => (
        <RowActions>
          {c.detail && <IconBtn icon={Eye} label="View" onClick={() => setDetailId(r._id)} />}
          {canWrite && <IconBtn icon={Pencil} label="Edit" onClick={() => setEditing(r)} />}
          {canDelete && <IconBtn icon={Trash2} label="Delete" tone="danger" onClick={() => setDel(r)} />}
        </RowActions>
      ),
    },
  ], [c, can, canWrite, canDelete]);

  return (
    <div className="space-y-5">
      <PageHeader title={c.title} subtitle={c.subtitle} actions={<>{c.headerActions?.({ list })}{canWrite && <button className="btn-primary" onClick={() => setEditing({})}><Plus className="h-4 w-4" />Add {c.noun.toLowerCase()}</button>}</>} />
      {c.top?.({ list })}
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchInput className="flex-1" value={list.filters.search} onChange={(v) => list.setFilter('search', v)} placeholder={c.searchPlaceholder || 'Search…'} />
        {(c.filters || []).map((f) => (
          <select key={f.key} className="btn-ghost h-[42px] rounded-full" value={list.filters[f.key] ?? ''} onChange={(e) => list.setFilter(f.key, e.target.value)} aria-label={f.label}>
            {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        ))}
      </div>
      <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload} onRowClick={c.detail ? (r) => setDetailId(r._id) : undefined}
        pagination={{ page: list.page, totalPages: list.meta.totalPages, total: list.meta.total, pageSize: list.pageSize, setPage: list.setPage, setPageSize: list.setPageSize }} />

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={`${editing?._id ? 'Edit' : 'Add'} ${c.noun.toLowerCase()}`}
        footer={<><button className="btn-ghost" type="button" onClick={() => setEditing(null)}>Cancel</button><SubmitButton form="res-form" loading={isSubmitting}>{editing?._id ? 'Save changes' : `Add ${c.noun.toLowerCase()}`}</SubmitButton></>}>
        <form id="res-form" onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
          {c.fields.map((f) => (
            <Field key={f.name} label={f.label} required={f.required} hint={f.hint} error={errors[f.name]?.message} className={f.full ? 'sm:col-span-2' : ''}>
              {f.type === 'textarea' ? <Textarea {...register(f.name)} />
                : f.type === 'select' ? <Select error={errors[f.name]} {...register(f.name)}>{f.options.map((o) => <option key={o} value={o}>{o}</option>)}</Select>
                  : <Input type={f.type || 'text'} step={f.step} min={f.min} inputMode={f.inputMode} error={errors[f.name]} {...register(f.name)} />}
            </Field>
          ))}
        </form>
      </Modal>
      <Modal open={!!detailId} onClose={() => setDetailId(null)} title={detail?.name || c.noun} size="md">
        {detail ? c.detail?.render(detail) : <div className="flex justify-center py-10"><Spinner /></div>}
      </Modal>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={confirmDelete} loading={delBusy} danger title={`Delete ${c.noun.toLowerCase()}?`} message={`"${del?.name || del?.title}" will be removed. Existing history is kept.`} confirmText="Delete" />
    </div>
  );
}
