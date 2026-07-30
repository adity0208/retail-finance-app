import React from 'react';
import { CheckCircle2, AlertTriangle, AlertCircle, Info } from 'lucide-react';

/**
 * ToastContainer — flat high-contrast notifications with vibrant burnt orange accent.
 */
export function ToastContainer({ toasts }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
    >
      {toasts.map((t) => {
        const isSuccess = t.type === 'success';
        const isWarn = t.type === 'warn';
        const isError = t.type === 'error';

        return (
          <div
            key={t.id}
            style={{ animation: 'posToastSlideUp 200ms cubic-bezier(0.16, 1, 0.3, 1) forwards' }}
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-xl border px-4 py-3 shadow-md transition-all ${
              isSuccess
                ? 'border-stone-800 bg-stone-900 text-stone-100'
                : isWarn
                ? 'border-amber-700 bg-amber-50 text-amber-950 border-l-4 border-l-amber-600'
                : isError
                ? 'border-rose-700 bg-rose-50 text-rose-950 border-l-4 border-l-rose-600'
                : 'border-stone-300 bg-white text-stone-900'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="shrink-0">
                {isSuccess && <CheckCircle2 className="h-4 w-4 text-orange-500" />}
                {isWarn && <AlertTriangle className="h-4 w-4 text-amber-600" />}
                {isError && <AlertCircle className="h-4 w-4 text-rose-600" />}
                {!isSuccess && !isWarn && !isError && <Info className="h-4 w-4 text-orange-600" />}
              </div>
              <p className="text-xs font-semibold leading-snug break-words">{t.message}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
