import { CheckCircle, XCircle } from 'lucide-react';
import { useTradingStore } from '../store/useTradingStore';

export function Toast() {
  const toast = useTradingStore((s) => s.toast);

  if (!toast) return null;

  return (
    <div
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-lg shadow-xl border animate-slide-up ${
        toast.type === 'success'
          ? 'bg-surface-raised border-accent-buy/30 text-accent-buy'
          : 'bg-surface-raised border-accent-sell/30 text-accent-sell'
      }`}
    >
      {toast.type === 'success' ? (
        <CheckCircle className="w-4 h-4 shrink-0" />
      ) : (
        <XCircle className="w-4 h-4 shrink-0" />
      )}
      <span className="text-sm font-medium text-white">{toast.message}</span>
    </div>
  );
}
