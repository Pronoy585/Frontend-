import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { UserRound, Store, Lock } from 'lucide-react';
import api, { parseError } from '../api/client';
import useFetch from '../hooks/useFetch';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, Tabs, Skeleton, Badge } from '../components/ui/Display';
import { Field, Input, Textarea, Select, Switch, SubmitButton, PasswordInput, applyServerErrors } from '../components/ui/Form';

const pw = z.string().min(8, 'At least 8 characters').regex(/[a-z]/, 'Add a lowercase letter').regex(/[A-Z]/, 'Add an uppercase letter').regex(/[0-9]/, 'Add a number');

function ProfileTab() {
  const { user, refresh } = useAuth();
  const toast = useToast();
  const pform = useForm({ resolver: zodResolver(z.object({ name: z.string().trim().min(2, 'Enter your name'), phone: z.string().optional() })), defaultValues: { name: user.name, phone: user.phone || '' } });
  const sform = useForm({
    resolver: zodResolver(z.object({ currentPassword: z.string().min(1, 'Required'), newPassword: pw, confirm: z.string().min(1, 'Confirm the new password') }).refine((d) => d.newPassword === d.confirm, { path: ['confirm'], message: 'Passwords do not match' })),
    defaultValues: { currentPassword: '', newPassword: '', confirm: '' },
  });
  const saveProfile = async (v) => {
    try { await api.patch('/auth/profile', v); await refresh(); toast.success('Profile updated'); } catch (e) { const err = parseError(e); applyServerErrors(pform, err.fields); if (!Object.keys(err.fields).length) toast.error(err.message); }
  };
  const savePassword = async (v) => {
    try { await api.patch('/auth/change-password', { currentPassword: v.currentPassword, newPassword: v.newPassword }); toast.success('Password changed'); sform.reset(); } catch (e) { const err = parseError(e); applyServerErrors(sform, err.fields); if (!Object.keys(err.fields).length) toast.error(err.message); }
  };
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <form onSubmit={pform.handleSubmit(saveProfile)} className="card space-y-4 p-5" noValidate>
        <h2 className="flex items-center gap-2 font-semibold"><UserRound className="h-[18px] w-[18px]" />Profile</h2>
        <Field label="Email"><Input value={user.email} disabled readOnly /></Field>
        <Field label="Role"><div><Badge tone="teal">{user.role?.name || user.role}</Badge></div></Field>
        <Field label="Full name" required error={pform.formState.errors.name?.message}><Input error={pform.formState.errors.name} {...pform.register('name')} /></Field>
        <Field label="Phone" error={pform.formState.errors.phone?.message}><Input type="tel" {...pform.register('phone')} /></Field>
        <SubmitButton loading={pform.formState.isSubmitting}>Save profile</SubmitButton>
      </form>
      <form onSubmit={sform.handleSubmit(savePassword)} className="card space-y-4 p-5" noValidate>
        <h2 className="flex items-center gap-2 font-semibold"><Lock className="h-[18px] w-[18px]" />Change password</h2>
        <Field label="Current password" required error={sform.formState.errors.currentPassword?.message}><PasswordInput autoComplete="current-password" error={sform.formState.errors.currentPassword} {...sform.register('currentPassword')} /></Field>
        <Field label="New password" required error={sform.formState.errors.newPassword?.message}><PasswordInput autoComplete="new-password" error={sform.formState.errors.newPassword} {...sform.register('newPassword')} /></Field>
        <Field label="Confirm new password" required error={sform.formState.errors.confirm?.message}><PasswordInput autoComplete="new-password" error={sform.formState.errors.confirm} {...sform.register('confirm')} /></Field>
        <SubmitButton loading={sform.formState.isSubmitting}>Update password</SubmitButton>
      </form>
    </div>
  );
}

const schema = z.object({
  pharmacyName: z.string().trim().min(2, 'Enter the pharmacy name'), address: z.string().optional(), phone: z.string().optional(), email: z.string().trim().email('Enter a valid email').or(z.literal('')),
  currency: z.string().trim().length(3, '3-letter code, e.g. BDT'), currencySymbol: z.string().max(4), timezone: z.string().min(1), dateFormat: z.string(),
  invoicePrefix: z.string().trim().min(1, 'Required').max(8), invoiceFooter: z.string().max(300).optional(),
  taxEnabled: z.boolean(), taxName: z.string().max(20), taxRate: z.coerce.number().min(0).max(100),
  stockAlertThreshold: z.coerce.number().int().min(0), expiryAlertDays: z.coerce.number().int().min(1).max(730), maxDiscountPercent: z.coerce.number().min(0).max(100),
});

function PharmacyTab() {
  const toast = useToast();
  const { reload } = useSettings();
  const { data, loading } = useFetch('/settings', {});
  const form = useForm({ resolver: zodResolver(schema) });
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = form;
  useEffect(() => {
    if (!data) return;
    reset({
      pharmacyName: data.pharmacyName, address: data.address || '', phone: data.phone || '', email: data.email || '', currency: data.currency, currencySymbol: data.currencySymbol, timezone: data.timezone, dateFormat: data.dateFormat,
      invoicePrefix: data.invoice?.prefix || 'INV', invoiceFooter: data.invoice?.footerNote || '', taxEnabled: !!data.tax?.enabled, taxName: data.tax?.name || 'VAT', taxRate: data.tax?.rate ?? 0,
      stockAlertThreshold: data.stockAlertThreshold, expiryAlertDays: data.expiryAlertDays, maxDiscountPercent: data.maxDiscountPercent,
    });
  }, [data, reset]);
  const onSubmit = async (v) => {
    const body = {
      pharmacyName: v.pharmacyName, address: v.address, phone: v.phone, email: v.email, currency: v.currency, currencySymbol: v.currencySymbol, timezone: v.timezone, dateFormat: v.dateFormat,
      invoice: { prefix: v.invoicePrefix, footerNote: v.invoiceFooter }, tax: { enabled: v.taxEnabled, name: v.taxName, rate: v.taxRate },
      stockAlertThreshold: v.stockAlertThreshold, expiryAlertDays: v.expiryAlertDays, maxDiscountPercent: v.maxDiscountPercent,
    };
    try { await api.put('/settings', body); await reload(); toast.success('Settings saved'); } catch (e) { const err = parseError(e); applyServerErrors(form, err.fields); if (!Object.keys(err.fields).length) toast.error(err.message); }
  };
  if (loading && !data) return <Skeleton className="h-96" />;
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="flex items-center gap-2 font-semibold sm:col-span-2"><Store className="h-[18px] w-[18px]" />Pharmacy</h2>
        <Field label="Pharmacy name" required error={errors.pharmacyName?.message}><Input error={errors.pharmacyName} {...register('pharmacyName')} /></Field>
        <Field label="Email" error={errors.email?.message}><Input type="email" error={errors.email} {...register('email')} /></Field>
        <Field label="Phone"><Input type="tel" {...register('phone')} /></Field>
        <Field label="Address"><Input {...register('address')} /></Field>
      </section>
      <section className="card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <h2 className="font-semibold sm:col-span-2 lg:col-span-4">Regional</h2>
        <Field label="Currency code" error={errors.currency?.message}><Input {...register('currency')} /></Field>
        <Field label="Currency symbol"><Input {...register('currencySymbol')} /></Field>
        <Field label="Timezone"><Input list="tzs" {...register('timezone')} /><datalist id="tzs"><option value="Asia/Dhaka" /><option value="UTC" /><option value="Asia/Kolkata" /><option value="Asia/Dubai" /></datalist></Field>
        <Field label="Date format"><Select {...register('dateFormat')}><option>DD-MM-YYYY</option><option>MM-DD-YYYY</option><option>YYYY-MM-DD</option></Select></Field>
      </section>
      <section className="card grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
        <h2 className="font-semibold sm:col-span-2 lg:col-span-3">Invoices & tax</h2>
        <Field label="Invoice prefix" error={errors.invoicePrefix?.message}><Input {...register('invoicePrefix')} /></Field>
        <Field label="Tax name"><Input {...register('taxName')} /></Field>
        <Field label="Tax rate (%)" error={errors.taxRate?.message}><Input type="number" step="0.01" min="0" {...register('taxRate')} /></Field>
        <div className="flex items-end pb-2"><Switch label="Charge tax on sales" {...register('taxEnabled')} /></div>
        <Field label="Invoice footer note" className="sm:col-span-2"><Textarea rows={2} {...register('invoiceFooter')} /></Field>
      </section>
      <section className="card grid gap-4 p-5 sm:grid-cols-3">
        <h2 className="font-semibold sm:col-span-3">Alerts & limits</h2>
        <Field label="Default low-stock level" error={errors.stockAlertThreshold?.message}><Input type="number" min="0" {...register('stockAlertThreshold')} /></Field>
        <Field label="Expiry warning (days)" error={errors.expiryAlertDays?.message}><Input type="number" min="1" {...register('expiryAlertDays')} /></Field>
        <Field label="Max discount without permission (%)" error={errors.maxDiscountPercent?.message}><Input type="number" min="0" max="100" {...register('maxDiscountPercent')} /></Field>
      </section>
      <div className="flex justify-end"><SubmitButton loading={isSubmitting}>Save settings</SubmitButton></div>
    </form>
  );
}

export default function Settings() {
  const { can } = useAuth();
  const [tab, setTab] = useState('profile');
  const tabs = [{ value: 'profile', label: 'My account' }, ...(can('settings:read') ? [{ value: 'pharmacy', label: 'Pharmacy' }] : [])];
  return (
    <div className="space-y-5">
      <PageHeader title="Settings" subtitle="Your account and pharmacy preferences." />
      <Tabs value={tab} onChange={setTab} tabs={tabs} />
      {tab === 'profile' ? <ProfileTab /> : <PharmacyTab />}
    </div>
  );
}
