import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function ToastContainer({ toasts, onDismiss }) {
  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex max-w-sm flex-col gap-2.5">
      {toasts.map((t) => {
        const isErr = t.type === 'error';
        const isInfo = t.type === 'info';
        const Icon = isErr ? AlertCircle : isInfo ? Info : CheckCircle2;
        const borderClass = isErr
          ? 'border-rose-200 dark:border-rose-800/70'
          : isInfo
          ? 'border-sky-200 dark:border-sky-800/70'
          : 'border-emerald-200 dark:border-emerald-800/70';
        const iconClass = isErr
          ? 'text-rose-500'
          : isInfo
          ? 'text-sky-500'
          : 'text-emerald-500';

        return (
          <div
            key={t.id}
            className={`flex items-start gap-3 rounded-2xl border ${borderClass} bg-white px-4 py-3 shadow-lg dark:bg-slate-900`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconClass}`} />
            <div className="min-w-0 flex-1">
              {t.title && (
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{t.title}</p>
              )}
              <p className="text-xs text-slate-600 dark:text-slate-300">{t.message}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
