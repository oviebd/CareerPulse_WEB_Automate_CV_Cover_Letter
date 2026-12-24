'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { cn, generateId } from '@/lib/utils';

type ToastKind = 'success' | 'error' | 'info';

/** A button in the message, such as Undo. */
interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastItem {
  id: string;
  message: string;
  kind: ToastKind;
  action?: ToastAction;
}

interface ToastContextValue {
  toast: (message: string, kind?: ToastKind, action?: ToastAction) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (message: string, kind: ToastKind = 'info', action?: ToastAction) => {
      const id = generateId();
      setItems((prev) => [...prev, { id, message, kind, action }]);
      const timer = setTimeout(() => dismiss(id), action ? 7000 : 4000);
      timersRef.current.set(id, timer);
    },
    [dismiss]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach(clearTimeout);
    };
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-24 z-[100] flex flex-col items-center gap-2 md:bottom-10"
      >
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
              'cp-toast pointer-events-auto flex min-h-12 max-w-md items-center gap-1 rounded-[24px] bg-[#14161b] py-1 pl-5 text-[15px] font-medium leading-snug text-white shadow-[0_12px_40px_rgba(20,24,33,.3)] animate-[toast-in_.4s_cubic-bezier(.22,1,.36,1)]',
              t.action ? 'pr-1.5' : 'pr-5'
            )}
          >
            {t.kind === 'error' ? (
              <span className="mr-2 h-2.5 w-2.5 shrink-0 rounded-full bg-[#ff8a66]" aria-hidden />
            ) : null}
            <span className="py-2">{t.message}</span>
            {t.action ? (
              <button
                type="button"
                className="min-h-[40px] shrink-0 rounded-[20px] px-4 font-semibold text-[#8fb2fa] transition-colors hover:bg-white/10"
                onClick={() => {
                  t.action?.onClick();
                  dismiss(t.id);
                }}
              >
                {t.action.label}
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
