import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { uid } from '@/lib/utils';
import { ToastViewport } from '@/components/ui/toast';
import { ToastContext, type Toast, type ToastInput } from './toast';

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef(new Map<string, number>());

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (input: ToastInput) => {
      const id = uid('toast');
      const next: Toast = {
        id,
        title: input.title,
        description: input.description,
        variant: input.variant ?? 'default',
        duration: input.duration ?? 4_500,
        action: input.action,
      };
      setToasts((current) => [...current.slice(-3), next]);
      timers.current.set(id, window.setTimeout(() => dismiss(id), next.duration));
      return id;
    },
    [dismiss],
  );

  const value = useMemo(() => ({ toasts, toast, dismiss }), [toasts, toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}
