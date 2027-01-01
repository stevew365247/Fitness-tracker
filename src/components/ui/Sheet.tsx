import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Optional right-hand action in the header, e.g. Delete. */
  action?: ReactNode;
  children: ReactNode;
}

/**
 * Bottom sheet. Registers a history entry while open so Android's back
 * gesture dismisses the sheet instead of leaving the app.
 */
export function Sheet({ open, onClose, title, action, children }: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const pushedRef = useRef(false);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;

    const { body } = document;
    const prevOverflow = body.style.overflow;
    body.style.overflow = 'hidden';

    history.pushState({ atlasSheet: true }, '');
    pushedRef.current = true;

    const onPop = () => {
      pushedRef.current = false;
      closeRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };

    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);

    const focusTimer = window.setTimeout(() => {
      const first = panelRef.current?.querySelector<HTMLElement>(
        'input, select, textarea, button:not([data-no-autofocus])',
      );
      if (first instanceof HTMLInputElement && first.type !== 'button') first.focus();
    }, 260);

    return () => {
      body.style.overflow = prevOverflow;
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
      window.clearTimeout(focusTimer);
      // Consume the history entry we added, unless the back gesture did.
      if (pushedRef.current) {
        pushedRef.current = false;
        history.back();
      }
    };
  }, [open]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      {/* Scrim: decorative, so the header's Close button is the only labelled one. */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-black/65 backdrop-blur-[2px]"
        style={{ animation: 'fade-in 180ms var(--ease-out)' }}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative max-h-[92dvh] overflow-y-auto rounded-t-[28px] border-t border-hairline-strong bg-surface"
        style={{
          animation: 'sheet-up 280ms var(--ease-out)',
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 20px)',
        }}
      >
        <div className="sticky top-0 z-10 bg-surface/95 px-5 pt-3 pb-3 backdrop-blur">
          <div className="mx-auto mb-3 h-1 w-9 rounded-full bg-[rgba(255,255,255,0.18)]" />
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h2>
            <div className="flex items-center gap-1">
              {action}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                data-no-autofocus
                className="grid h-9 w-9 place-items-center rounded-full text-muted active:bg-raised active:text-ink"
              >
                <Icon name="close" size={18} />
              </button>
            </div>
          </div>
        </div>
        <div className="px-5 pt-1">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
