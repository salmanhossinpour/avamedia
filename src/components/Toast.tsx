import { CheckCircle2, Info } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'success' | 'info';
}

export function Toast({ toast }: { toast: ToastMessage | null }) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-fade-in fixed bottom-20 left-4 z-[95] flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#14171F]/95 px-4 py-3 text-sm font-medium text-white shadow-xl backdrop-blur-md md:bottom-6 md:left-6"
    >
      {toast.tone === 'info' ? (
        <Info className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
      )}
      <span>{toast.text}</span>
    </div>
  );
}
