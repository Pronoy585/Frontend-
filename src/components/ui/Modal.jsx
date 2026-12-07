import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, AlertTriangle, Loader2 } from 'lucide-react';

const SIZES = { sm: 'sm:max-w-md', md: 'sm:max-w-2xl', lg: 'sm:max-w-4xl', xl: 'sm:max-w-6xl' };

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md', dismissible = true }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.activeElement;
    const onKey = (e) => { if (e.key === 'Escape' && dismissible) onClose?.(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [open, onClose, dismissible]);

  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 animate-pop bg-teal-950/50 backdrop-blur-[2px]" onClick={() => dismissible && onClose?.()} />
      <div
        ref={ref}
        tabIndex={-1}
        className={`relative flex max-h-[92dvh] w-full animate-pop flex-col rounded-t-3xl bg-white shadow-lift outline-none sm:rounded-3xl ${SIZES[size]}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-ink-100 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-ink-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="-mr-2 rounded-full p-2 text-ink-500 transition hover:bg-ink-100 hover:text-ink" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-ink-100 px-5 py-4 sm:px-6">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmText = 'Confirm', danger = false, loading = false, children }) {
  return (
    <Modal
      open={open} onClose={loading ? undefined : onClose} size="sm" title={title} dismissible={!loading}
      footer={(
        <>
          <button className="btn-ghost" onClick={onClose} disabled={loading}>Cancel</button>
          <button className={danger ? 'btn-danger' : 'btn-dark'} onClick={onConfirm} disabled={loading}>
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}{confirmText}
          </button>
        </>
      )}
    >
      <div className="flex gap-3">
        {danger && <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-bad-soft text-bad"><AlertTriangle className="h-5 w-5" /></span>}
        <div className="min-w-0 text-sm text-ink-700">
          <p>{message}</p>
          {children}
        </div>
      </div>
    </Modal>
  );
}
