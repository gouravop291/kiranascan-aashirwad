import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-16 left-0 right-0 z-50 px-3 pointer-events-none flex flex-col items-center gap-2 no-print">
      {toasts.map((toast) => {
        const styles =
          toast.variant === 'success'
            ? 'bg-emerald-600 text-white border-emerald-400/50'
            : toast.variant === 'warning'
              ? 'bg-amber-500 text-slate-950 border-amber-300'
              : toast.variant === 'error'
                ? 'bg-rose-600 text-white border-rose-400/50'
                : 'bg-slate-800 text-white border-slate-600';

        const Icon =
          toast.variant === 'success'
            ? CheckCircle2
            : toast.variant === 'warning'
              ? AlertTriangle
              : toast.variant === 'error'
                ? XCircle
                : Info;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto max-w-md w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border shadow-lg text-sm font-medium ${styles}`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="p-1 opacity-80 hover:opacity-100"
              aria-label="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
