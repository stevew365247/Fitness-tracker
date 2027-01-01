import { useEffect, type ReactNode } from 'react';
import { Icon } from './Icon';

/** A full-screen view above the tabs, with its own back affordance. */
export function OverlayScreen({
  title, onBack, action, children,
}: {
  title: string;
  onBack: () => void;
  action?: ReactNode;
  children: ReactNode;
}) {
  // Lock the page behind, as sheets do, so a flick past the end of this screen
  // does not scroll the tab underneath it.
  useEffect(() => {
    const { body } = document;
    const previous = body.style.overflow;
    body.style.overflow = 'hidden';
    return () => {
      body.style.overflow = previous;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-45 overflow-y-auto overscroll-contain bg-bg"
      style={{ animation: 'fade-in 200ms var(--ease-out)' }}
      role="region"
      aria-label={title}
    >
      <div className="mx-auto max-w-[520px] pb-10" style={{ paddingTop: 'max(env(safe-area-inset-top,0px), 8px)' }}>
        <header className="flex items-center gap-2 px-3 pb-4 pt-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted active:bg-surface active:text-ink"
          >
            <Icon name="chevron-left" size={22} />
          </button>
          <h1 className="flex-1 truncate text-[20px] font-light tracking-[-0.02em]">{title}</h1>
          {action}
        </header>
        {children}
      </div>
    </div>
  );
}
