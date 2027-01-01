import type { ReactNode } from 'react';
import { Icon } from './Icon';

interface CardProps {
  children: ReactNode;
  className?: string;
  /** Renders the card as a button with a chevron affordance. */
  onClick?: () => void;
  label?: string;
}

export function Card({ children, className = '', onClick, label }: CardProps) {
  const base = `card p-5 ${className}`;
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className={`${base} w-full text-left transition-[transform,background-color] duration-150 active:scale-[0.985] active:bg-raised`}
      >
        {children}
      </button>
    );
  }
  return <div className={base}>{children}</div>;
}

export function CardHeader({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="eyebrow">{title}</h2>
      {action && (
        <button
          type="button"
          onClick={onAction}
          className="flex items-center gap-0.5 text-[13px] font-medium text-champagne active:opacity-60"
        >
          {action}
          <Icon name="chevron-right" size={14} strokeWidth={2} />
        </button>
      )}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3 px-1">
      <h2 className="eyebrow">{children}</h2>
      {action}
    </div>
  );
}
