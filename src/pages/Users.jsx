import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Pencil, Trash2, Lock, Save } from 'lucide-react';
import api, { parseError } from '../api/client';
import useList from '../hooks/useList';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, Tabs, SearchInput, Badge, Avatar, Skeleton } from '../components/ui/Display';
import DataTable, { RowActions, IconBtn } from '../components/ui/DataTable';
import { Modal, ConfirmDialog } from '../components/ui/Modal';
import { Field, Input, Select, Switch, SubmitButton, PasswordInput, applyServerErrors } from '../components/ui/Form';
import { cx } from '../utils/format';

const pw = z.string().min(8, 'At least 8 characters').regex(/[a-z]/, 'Add a lowercase letter').regex(/[A-Z]/, 'Add an uppercase letter').regex(/[0-9]/, 'Add a number');
const baseUser = { name: z.string().trim().min(2, 'Enter a name'), email: z.string().trim().email('Enter a valid email'), roleId: z.string().min(1, 'Choose a role'), phone: z.string().optional(), isActive: z.boolean() };
const createSchema = z.object({ ...baseUser, password: pw });
const editSchema = z.object({ ...baseUser, password: z.union([z.literal(''), pw]).optional() });

function UserForm({ user, open, onClose, roles, onSaved }) {
  const toast = useToast();
  const isEdit = !!user?._id;
  const form = useForm({ resolver: zodResolver(isEdit ? editSchema : createSchema) });
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = form;
  useEffect(() => {
    if (open) reset(isEdit ? { name: user.name, email: user.email, roleId: user.role?._id || '', phone: user.phone || '', isActive: user.isActive, password: '' } : { name: '', email: '', roleId: '', phone: '', isActive: true, password: '' });
  }, [open, user]); // eslint-disable-line react-hooks/exhaustive-deps
  const onSubmit = async (v) => {
    const body = { ...v }; if (isEdit && !body.password) delete body.password;
    try { if (isEdit) await api.put(`/users/${user._id}`, body); else await api.post('/users', body); toast.success(isEdit ? 'User updated' : 'User created'); onSaved(); onClose(); }
    catch (e) { const err = parseError(e); applyServerErrors(form, err.fields); if (!Object.keys(err.fields).length) toast.error(err.message); }
  };
  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Edit user' : 'Add user'}
      footer={<><button className="btn-ghost" type="button" onClick={onClose}>Cancel</button><SubmitButton form="user-form" loading={isSubmitting}>{isEdit ? 'Save changes' : 'Create user'}</SubmitButton></>}>
      <form id="user-form" onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <Field label="Full name" required error={errors.name?.message}><Input error={errors.name} {...register('name')} /></Field>
        <Field label="Email" required error={errors.email?.message}><Input type="email" error={errors.email} {...register('email')} /></Field>
        <Field label="Role" required error={errors.roleId?.message}><Select error={errors.roleId} {...register('roleId')}><option value="">Select role</option>{roles.map((r) => <option key={r._id} value={r._id}>{r.name}</option>)}</Select></Field>
        <Field label="Phone" error={errors.phone?.message}><Input type="tel" {...register('phone')} /></Field>
        <Field label={isEdit ? 'New password' : 'Password'} required={!isEdit} hint={isEdit ? 'Leave blank to keep the current one' : '8+ characters with upper, lower case and a number'} error={errors.password?.message} className="sm:col-span-2"><PasswordInput autoComplete="new-password" error={errors.password} {...register('password')} /></Field>
        <div className="sm:col-span-2"><Switch label="Account active" {...register('isActive')} /></div>
      </form>
    </Modal>
  );
}

function UsersTab({ roles }) {
  const { user: me, can } = useAuth();
  const { dateTime } = useSettings();
  const toast = useToast();
  const list = useList('/users', { search: '', role: '', status: '' });
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);
  const columns = useMemo(() => [
    { key: 'name', header: 'User', primary: true, render: (u) => <div className="flex min-w-0 items-center gap-3"><Avatar name={u.name} src={u.avatar} /><div className="min-w-0"><p className="truncate font-medium">{u.name}{u._id === me._id && <span className="ml-1 text-xs text-ink-400">(you)</span>}</p><p className="truncate text-xs text-ink-500">{u.email}</p></div></div> },
    { key: 'role', header: 'Role', render: (u) => <Badge tone="teal">{u.role?.name}</Badge> },
    { key: 'isActive', header: 'Status', render: (u) => <Badge tone={u.isActive ? 'green' : 'gray'}>{u.isActive ? 'Active' : 'Inactive'}</Badge> },
    { key: 'lastLogin', header: 'Last login', render: (u) => (u.lastLogin ? dateTime(u.lastLogin) : 'Never') },
    { key: 'actions', header: '', align: 'right', render: (u) => <RowActions>{can('users:write') && <IconBtn icon={Pencil} label="Edit" onClick={() => setEdit(u)} />}{can('users:delete') && u._id !== me._id && <IconBtn icon={Trash2} label="Delete" tone="danger" onClick={() => setDel(u)} />}</RowActions> },
  ], [me, can, dateTime]);
  const remove = async () => { setBusy(true); try { await api.delete(`/users/${del._id}`); toast.success('User deleted'); setDel(null); list.reload(); } catch (e) { toast.error(parseError(e).message); } finally { setBusy(false); } };
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchInput className="flex-1" value={list.filters.search} onChange={(v) => list.setFilter('search', v)} placeholder="Search name or email…" />
        <select className="btn-ghost h-[42px] rounded-full" value={list.filters.role} onChange={(e) => list.setFilter('role', e.target.value)} aria-label="Role"><option value="">All roles</option>{roles.map((r) => <option key={r._id} value={r._id}>{r.name}</option>)}</select>
        <select className="btn-ghost h-[42px] rounded-full" value={list.filters.status} onChange={(e) => list.setFilter('status', e.target.value)} aria-label="Status"><option value="">Any status</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
        {can('users:write') && <button className="btn-primary" onClick={() => setEdit({})}><Plus className="h-4 w-4" />Add user</button>}
      </div>
      <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload}
        pagination={{ page: list.page, totalPages: list.meta.totalPages, total: list.meta.total, pageSize: list.pageSize, setPage: list.setPage, setPageSize: list.setPageSize }} />
      <UserForm open={edit !== null} user={edit} roles={roles} onClose={() => setEdit(null)} onSaved={list.reload} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} onConfirm={remove} loading={busy} danger title="Delete user?" message={`${del?.name} will lose access immediately. Their past activity is kept.`} confirmText="Delete" />
    </div>
  );
}

function RolesTab({ roles, reloadRoles }) {
  const { can } = useAuth();
  const toast = useToast();
  const { data: catalogue } = useFetch('/users/permissions', {}, { enabled: can('roles:read') || can('roles:manage') });
  const [sel, setSel] = useState(null);
  const [perms, setPerms] = useState([]);
  const [busy, setBusy] = useState(false);
  const role = roles.find((r) => r._id === sel) || roles[0];
  useEffect(() => { if (role) { setSel(role._id); setPerms(role.permissions); } }, [role?._id, roles]); // eslint-disable-line react-hooks/exhaustive-deps
  const grouped = useMemo(() => { const g = {}; (catalogue || []).forEach((p) => { (g[p.resource] ||= []).push(p); }); return g; }, [catalogue]);
  const locked = !role || role.permissions.includes('*') || !can('roles:manage');
  const toggle = (k) => setPerms((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const save = async () => {
    setBusy(true);
    try { await api.put(`/users/roles/${role._id}`, { permissions: perms.filter((p) => p !== 'roles:manage') }); toast.success('Role updated'); reloadRoles(); }
    catch (e) { toast.error(parseError(e).message); } finally { setBusy(false); }
  };
  if (!role) return <Skeleton className="h-64" />;
  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <ul className="card space-y-1 p-2">
        {roles.map((r) => <li key={r._id}><button onClick={() => { setSel(r._id); setPerms(r.permissions); }} className={cx('flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition', r._id === role._id ? 'bg-teal-900 text-white' : 'hover:bg-teal-50')}><span>{r.name}</span><span className={cx('text-xs', r._id === role._id ? 'text-teal-100' : 'text-ink-400')}>{r.userCount} users</span></button></li>)}
      </ul>
      <div className="card p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">{role.name}</h2><p className="text-xs text-ink-500">{role.description}</p></div>
          {role.permissions.includes('*') ? <Badge tone="lime"><Lock className="mr-1 h-3 w-3" />Full access (locked)</Badge> : !locked && <button className="btn-primary btn-sm" onClick={save} disabled={busy}><Save className="h-4 w-4" />Save permissions</button>}</div>
        {role.permissions.includes('*') ? <p className="text-sm text-ink-500">The Super Admin role has every permission and cannot be edited.</p> : (
          <div className="grid gap-4 sm:grid-cols-2">
            {Object.entries(grouped).map(([res, items]) => (
              <fieldset key={res} className="rounded-2xl bg-canvas p-3"><legend className="px-1 text-xs font-semibold uppercase tracking-wide text-ink-500">{res.replace(/_/g, ' ')}</legend>
                <div className="space-y-1.5">{items.filter((p) => p.key !== 'roles:manage').map((p) => (
                  <label key={p.key} className={cx('flex items-center gap-2 text-sm', locked && 'opacity-60')}><input type="checkbox" className="h-4 w-4 accent-teal-900" disabled={locked} checked={perms.includes(p.key)} onChange={() => toggle(p.key)} />{p.action.replace(/_/g, ' ')}</label>))}</div>
              </fieldset>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ActivityTab() {
  const { dateTime } = useSettings();
  const list = useList('/users/activity-logs', { search: '', action: '', entity: '' }, { limit: 20 });
  const columns = [
    { key: 'createdAt', header: 'When', primary: true, render: (l) => dateTime(l.createdAt) },
    { key: 'userName', header: 'User', render: (l) => l.userName || '—' },
    { key: 'action', header: 'Action', render: (l) => <Badge tone="teal">{l.action}</Badge> },
    { key: 'entity', header: 'Entity', render: (l) => l.entity || '—' },
    { key: 'description', header: 'Details', render: (l) => l.description || '—' },
    { key: 'ip', header: 'IP', render: (l) => l.ip || '—', hideOnMobile: true },
  ];
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <SearchInput className="flex-1" value={list.filters.search} onChange={(v) => list.setFilter('search', v)} placeholder="Search activity…" />
        <select className="btn-ghost h-[42px] rounded-full" value={list.filters.entity} onChange={(e) => list.setFilter('entity', e.target.value)} aria-label="Entity"><option value="">All entities</option>{['User', 'Role', 'Medicine', 'Sale', 'Purchase', 'Payment', 'Customer', 'Supplier', 'Expense', 'Setting'].map((x) => <option key={x}>{x}</option>)}</select>
      </div>
      <DataTable columns={columns} rows={list.data} loading={list.loading} error={list.error} onRetry={list.reload}
        pagination={{ page: list.page, totalPages: list.meta.totalPages, total: list.meta.total, pageSize: list.pageSize, setPage: list.setPage, setPageSize: list.setPageSize }} />
    </div>
  );
}

export default function Users() {
  const { can } = useAuth();
  const [sp, setSp] = useSearchParams();
  const tab = sp.get('tab') || 'users';
  const { data: roles, reload } = useFetch('/users/roles', {});
  const tabs = [{ value: 'users', label: 'Users' }, ...(can('roles:read', 'roles:manage') ? [{ value: 'roles', label: 'Roles & permissions' }] : []), ...(can('activity:read') ? [{ value: 'activity', label: 'Activity log' }] : [])];
  return (
    <div className="space-y-5">
      <PageHeader title="Users & access" subtitle="Staff accounts, role permissions and the audit trail." />
      <Tabs value={tab} onChange={(v) => setSp({ tab: v })} tabs={tabs} />
      {tab === 'users' && <UsersTab roles={roles || []} />}
      {tab === 'roles' && <RolesTab roles={roles || []} reloadRoles={reload} />}
      {tab === 'activity' && <ActivityTab />}
    </div>
  );
}
