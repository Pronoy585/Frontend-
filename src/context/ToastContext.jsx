import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

const ToastCtx = createContext(null);

const STYLE = {
  success: { icon: CheckCircle2, bar: 'bg-ok', iconCls: 'text-ok' },
  error: { icon: XCircle, bar: 'bg-bad', iconCls: 'text-bad' },
  warning: { icon: AlertTriangle, bar: 'bg-warn', iconCls: 'text-warn' },
  info: { icon: Info, bar: 'bg-teal-700', iconCls: 'text-teal-700' },
};

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const id = useRef(0);

  const dismiss = useCallback((tid) => setItems((l) => l.filter((t) => t.id !== tid)), []);
  const push = useCallback((type, message, title) => {
    id.current += 1;
    const tid = id.current;
    setItems((l) => [...l.slice(-3), { id: tid, type, message, title }]);
    setTimeout(() => dismiss(tid), type === 'error' ? 6500 : 4000);
  }, [dismiss]);

  const api = useMemo(() => ({
    success: (m, t) => push('success', m, t), error: (m, t) => push('error', m, t),
    warning: (m, t) => push('warning', m, t), info: (m, t) => push('info', m, t),
  }), [push]);

  return (
    <ToastCtx.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-3 top-3 z-[100] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-5 sm:top-5" aria-live="polite">
        {items.map((t) => {
          const s = STYLE[t.type];
          const Icon = s.icon;
          return (
            <div key={t.id} role="status" className="pointer-events-auto flex w-full max-w-sm animate-toast-in overflow-hidden rounded-2xl bg-white shadow-lift ring-1 ring-ink-200 sm:w-96">
              <span className={`w-1.5 shrink-0 ${s.bar}`} />
              <Icon className={`mt-3.5 ml-3 h-5 w-5 shrink-0 ${s.iconCls}`} />
              <div className="min-w-0 flex-1 px-3 py-3">
                {t.title && <p className="text-sm font-semibold">{t.title}</p>}
                <p className="break-words text-sm text-ink-700">{t.message}</p>
              </div>
              <button onClick={() => dismiss(t.id)} className="p-3 text-ink-400 hover:text-ink" aria-label="Dismiss"><X className="h-4 w-4" /></button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
};
