import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ShieldCheck, PackageCheck, BarChart3, MailCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api, { parseError } from '../../api/client';
import { Field, Input, PasswordInput, SubmitButton, applyServerErrors } from '../../components/ui/Form';

const strongPassword = z.string().min(8, 'At least 8 characters').regex(/[a-z]/, 'Add a lowercase letter').regex(/[A-Z]/, 'Add an uppercase letter').regex(/[0-9]/, 'Add a number');
const emailField = z.string().trim().min(1, 'Email is required').email('Enter a valid email address');

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-teal-900 via-teal-900 to-teal-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-lime/10 blur-3xl" />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-lime/10 blur-3xl" />
        <div className="relative flex items-center gap-3">
          {/* Replace /public/pharmanova-logo.webp to change the project brand logo. */}
          <img src="/pharmanova-logo.webp" alt="PharmaNova logo" className="h-16 w-16 rounded-2xl object-contain" />
          <span className="text-2xl font-semibold">PharmaNova</span>
        </div>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-semibold leading-tight">Run your pharmacy with <span className="text-lime">confidence</span>.</h2>
          <p className="mt-4 text-teal-100/80">Inventory by batch, FEFO selling, a fast point of sale and clear reports — all in one place.</p>
          <ul className="mt-8 space-y-4 text-sm">
            {[[PackageCheck, 'Batch-level stock with expiry alerts'], [ShieldCheck, 'Role-based access and audit trail'], [BarChart3, 'Real profit & loss from actual costs']].map(([Icon, t]) => (
              <li key={t} className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-lime"><Icon className="h-[18px] w-[18px]" /></span>{t}</li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-teal-100/60">© {new Date().getFullYear()} PharmaNova</p>
      </aside>
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md animate-fade-up">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <img src="/pharmanova-logo.webp" alt="PharmaNova logo" className="h-14 w-14 rounded-xl object-contain" />
            <span className="text-xl font-semibold">PharmaNova</span>
          </div>
          <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
          <p className="mb-7 mt-1.5 text-sm text-ink-500">{subtitle}</p>
          <div className="card p-5 sm:p-7">{children}</div>
          <div className="mt-5 text-center text-sm text-ink-500">{footer}</div>
        </div>
      </main>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState('');
  const form = useForm({ resolver: zodResolver(z.object({ email: emailField, password: z.string().min(1, 'Password is required') })), defaultValues: { email: '', password: '' } });
  const { register, handleSubmit, formState: { errors, isSubmitting } } = form;

  const onSubmit = async (v) => {
    setFormError('');
    try {
      const user = await login(v.email, v.password);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (e) { setFormError(parseError(e).message); }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to manage your pharmacy." footer={<>New here? <Link to="/register" className="font-medium text-teal-800 underline-offset-4 hover:underline">Create an account</Link></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {formError && <div role="alert" className="rounded-xl bg-bad-soft px-4 py-3 text-sm text-red-700">{formError}</div>}
        <Field label="Email" error={errors.email?.message}><Input type="email" autoComplete="email" placeholder="you@pharmacy.com" error={errors.email} {...register('email')} /></Field>
        <Field label="Password" error={errors.password?.message}><PasswordInput autoComplete="current-password" placeholder="Your password" error={errors.password} {...register('password')} /></Field>
        <div className="text-right"><Link to="/forgot-password" className="text-xs font-medium text-teal-800 hover:underline">Forgot password?</Link></div>
        <SubmitButton loading={isSubmitting} className="btn-primary w-full">Log in</SubmitButton>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register: signUp } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [formError, setFormError] = useState('');
  const schema = z.object({
    name: z.string().trim().min(2, 'Enter your full name'), email: emailField, password: strongPassword, confirm: z.string().min(1, 'Confirm your password'),
  }).refine((d) => d.password === d.confirm, { path: ['confirm'], message: 'Passwords do not match' });
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', email: '', password: '', confirm: '' } });
  const { register, handleSubmit, formState: { errors, isSubmitting } } = form;

  const onSubmit = async (v) => {
    setFormError('');
    try {
      await signUp({ name: v.name, email: v.email, password: v.password });
      toast.success('Account created. Welcome to PharmaNova!');
      navigate('/', { replace: true });
    } catch (e) {
      const err = parseError(e);
      applyServerErrors(form, err.fields);
      setFormError(Object.keys(err.fields).length ? '' : err.message);
    }
  };

  return (
    <AuthShell title="Create your account" subtitle="The first account becomes the Super Admin; later sign-ups start as Cashier." footer={<>Already registered? <Link to="/login" className="font-medium text-teal-800 hover:underline">Log in</Link></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {formError && <div role="alert" className="rounded-xl bg-bad-soft px-4 py-3 text-sm text-red-700">{formError}</div>}
        <Field label="Full name" error={errors.name?.message}><Input autoComplete="name" placeholder="Your name" error={errors.name} {...register('name')} /></Field>
        <Field label="Email" error={errors.email?.message}><Input type="email" autoComplete="email" placeholder="you@pharmacy.com" error={errors.email} {...register('email')} /></Field>
        <Field label="Password" error={errors.password?.message} hint="8+ characters with upper, lower case and a number"><PasswordInput autoComplete="new-password" error={errors.password} {...register('password')} /></Field>
        <Field label="Confirm password" error={errors.confirm?.message}><PasswordInput autoComplete="new-password" error={errors.confirm} {...register('confirm')} /></Field>
        <SubmitButton loading={isSubmitting} className="btn-primary w-full">Create account</SubmitButton>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(null);
  const [formError, setFormError] = useState('');
  const form = useForm({ resolver: zodResolver(z.object({ email: emailField })), defaultValues: { email: '' } });
  const { register, handleSubmit, formState: { errors, isSubmitting } } = form;

  const onSubmit = async (v) => {
    setFormError('');
    try {
      const { data } = await api.post('/auth/forgot-password', v);
      setSent({ link: data.data && data.data.devResetLink });
    } catch (e) { setFormError(parseError(e).message); }
  };

  return (
    <AuthShell title="Forgot your password?" subtitle="Enter your email and we'll send a reset link." footer={<Link to="/login" className="font-medium text-teal-800 hover:underline">Back to log in</Link>}>
      {sent ? (
        <div className="space-y-4 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-lime-100 text-teal-900"><MailCheck className="h-6 w-6" /></span>
          <p className="text-sm text-ink-700">If an account exists for that email, a reset link has been sent. It stays valid for 30 minutes.</p>
          {sent.link && (
            <div className="rounded-xl bg-warn-soft p-3 text-left text-xs text-yellow-800">
              <b>Development mode:</b> email is not configured on the server, so use this link directly:
              <Link to={sent.link.replace(/^https?:\/\/[^/]+/, '')} className="mt-1 block break-all font-medium underline">{sent.link}</Link>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {formError && <div role="alert" className="rounded-xl bg-bad-soft px-4 py-3 text-sm text-red-700">{formError}</div>}
          <Field label="Email" error={errors.email?.message}><Input type="email" autoComplete="email" error={errors.email} {...register('email')} /></Field>
          <SubmitButton loading={isSubmitting} className="btn-primary w-full">Send reset link</SubmitButton>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const navigate = useNavigate();
  const toast = useToast();
  const [formError, setFormError] = useState('');
  const schema = z.object({ password: strongPassword, confirm: z.string().min(1, 'Confirm your password') }).refine((d) => d.password === d.confirm, { path: ['confirm'], message: 'Passwords do not match' });
  const form = useForm({ resolver: zodResolver(schema), defaultValues: { password: '', confirm: '' } });
  const { register, handleSubmit, formState: { errors, isSubmitting } } = form;

  const onSubmit = async (v) => {
    setFormError('');
    try {
      await api.post('/auth/reset-password', { token, password: v.password });
      toast.success('Password updated. You can log in now.');
      navigate('/login', { replace: true });
    } catch (e) { setFormError(parseError(e).message); }
  };

  return (
    <AuthShell title="Set a new password" subtitle="Choose a strong password you haven't used before." footer={<Link to="/login" className="font-medium text-teal-800 hover:underline">Back to log in</Link>}>
      {!token ? (
        <p className="text-sm text-bad">This reset link is missing its token. Request a new one from the <Link to="/forgot-password" className="underline">forgot password</Link> page.</p>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {formError && <div role="alert" className="rounded-xl bg-bad-soft px-4 py-3 text-sm text-red-700">{formError}</div>}
          <Field label="New password" error={errors.password?.message}><PasswordInput autoComplete="new-password" error={errors.password} {...register('password')} /></Field>
          <Field label="Confirm password" error={errors.confirm?.message}><PasswordInput autoComplete="new-password" error={errors.confirm} {...register('confirm')} /></Field>
          <SubmitButton loading={isSubmitting} className="btn-primary w-full">Reset password</SubmitButton>
        </form>
      )}
    </AuthShell>
  );
}
