import { Children, cloneElement, forwardRef, isValidElement, useId, useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { cx } from '../../utils/format';

export function Field({ label, error, hint, required, children, className }) {
  const id = useId();
  // Associate the label with its control so screen readers (and tests) can find it by label.
  const only = Children.count(children) === 1 && isValidElement(children) && typeof children.type === 'string' || (isValidElement(children) && (children.type.render || children.type.$$typeof));
  const control = isValidElement(children) && only && !children.props.id ? cloneElement(children, { id }) : children;
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="label">{label}{required && <span className="text-bad"> *</span>}</label>}
      {control}
      {error ? <p className="mt-1 text-xs text-bad" role="alert">{error}</p> : hint ? <p className="mt-1 text-xs text-ink-400">{hint}</p> : null}
    </div>
  );
}

export const Input = forwardRef(function Input({ error, className, ...props }, ref) {
  return <input ref={ref} className={cx('input', error && 'input-error', className)} aria-invalid={!!error} {...props} />;
});

export const Textarea = forwardRef(function Textarea({ error, className, rows = 3, ...props }, ref) {
  return <textarea ref={ref} rows={rows} className={cx('input py-2.5', error && 'input-error', className)} {...props} />;
});

export const Select = forwardRef(function Select({ error, className, children, ...props }, ref) {
  return <select ref={ref} className={cx('input appearance-none bg-[url(\'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="%235d7371" stroke-width="2" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>\')] bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-9', error && 'input-error', className)} {...props}>{children}</select>;
});

export const PasswordInput = forwardRef(function PasswordInput({ error, className, ...props }, ref) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input ref={ref} type={show ? 'text' : 'password'} className={cx('input pr-11', error && 'input-error', className)} aria-invalid={!!error} {...props} />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-ink-400 hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
});

export const Switch = forwardRef(function Switch({ label, className, ...props }, ref) {
  return (
    <label className={cx('flex cursor-pointer items-center gap-3 text-sm', className)}>
      <span className="relative inline-flex h-6 w-11 shrink-0">
        <input ref={ref} type="checkbox" className="peer sr-only" {...props} />
        <span className="absolute inset-0 rounded-full bg-ink-200 transition peer-checked:bg-teal-900 peer-focus-visible:ring-2 peer-focus-visible:ring-lime" />
        <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5 peer-checked:bg-lime" />
      </span>
      <span>{label}</span>
    </label>
  );
});

export function SubmitButton({ loading, children, className = 'btn-dark', ...props }) {
  return (
    <button type="submit" className={className} disabled={loading || props.disabled} {...props}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}{children}
    </button>
  );
}

/** Applies server-side field errors ({field: message}) to a react-hook-form instance. */
export function applyServerErrors(form, fields) {
  Object.entries(fields || {}).forEach(([name, message]) => form.setError(name, { type: 'server', message }));
}
