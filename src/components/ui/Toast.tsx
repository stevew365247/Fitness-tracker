import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from './Icon';

interface ToastMessage {
  id: number;
  text: string;
  icon: IconName;
  undo?: () => void;
}

const ToastContext = createContext<{
  toast: (text: string, opts?: { icon?: IconName; undo?: () => void }) => void;
}>({ toast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ToastMessage[]>([]);

  const toast = useCallback(
    (text: string, opts?: { icon?: IconName; undo?: () => void }) => {
      const id = Date.now() + Math.random();
      setMessages((m) => [...m.slice(-2), { id, text, icon: opts?.icon ?? 'check', undo: opts?.undo }]);
      window.setTimeout(() => setMessages((m) => m.filter((x) => x.id !== id)), opts?.undo ? 5200 : 2600);
    },
    [],
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div
          className="pointer-events-none fixed inset-x-0 z-[60] flex flex-col items-center gap-2 px-4"
          style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 92px)' }}
          aria-live="polite"
        >
          {messages.map((m) => (
            <div
              key={m.id}
              className="pointer-events-auto flex max-w-full items-center gap-3 rounded-full border border-hairline-strong bg-overlay/95 py-2.5 pl-4 pr-2 shadow-[0_8px_30px_rgba(0,0,0,0.5)] backdrop-blur"
              style={{ animation: 'fade-up 220ms var(--ease-out)' }}
            >
              <Icon name={m.icon} size={16} className="shrink-0 text-champagne" />
              <span className="truncate text-[13.5px]">{m.text}</span>
              {m.undo ? (
                <button
                  type="button"
                  onClick={() => {
                    m.undo?.();
                    setMessages((x) => x.filter((t) => t.id !== m.id));
                  }}
                  className="shrink-0 rounded-full px-3 py-1 text-[13px] font-semibold text-champagne active:opacity-60"
                >
                  Undo
                </button>
              ) : (
                <span className="w-1" />
              )}
            </div>
          ))}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}
