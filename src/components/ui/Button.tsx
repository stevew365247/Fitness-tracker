import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  full?: boolean;
  children: ReactNode;
}

const styles: Record<Variant, string> = {
  primary: 'bg-champagne text-[#0A0A0B] font-semibold active:bg-[#B89851]',
  secondary: 'bg-raised text-ink border border-hairline active:bg-overlay',
  ghost: 'text-muted active:text-ink',
  danger: 'bg-transparent text-[#E0685F] border border-[rgba(224,104,95,0.3)] active:bg-[rgba(224,104,95,0.08)]',
};

export function Button({ variant = 'primary', full, className = '', children, ...rest }: Props) {
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl px-5 text-[15px]
        transition-[transform,background-color,opacity] duration-150 active:scale-[0.98]
        disabled:pointer-events-none disabled:opacity-35
        ${styles[variant]} ${full ? 'w-full' : ''} ${className}`}
    >
      {children}
    </button>
  );
}
