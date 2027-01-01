import type { InputHTMLAttributes, ReactNode } from 'react';

export function Label({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <span className="eyebrow">{children}</span>
      {hint && <span className="text-[12px] text-faint">{hint}</span>}
    </div>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  suffix?: string;
  invalid?: boolean;
  /** Renders the value large, for the primary input of a sheet. */
  display?: boolean;
}

export function Field({ suffix, invalid, display, className = '', ...rest }: FieldProps) {
  return (
    <div
      className={`flex items-center gap-2 rounded-2xl border bg-raised px-4
        ${display ? 'h-[72px]' : 'h-[54px]'}
        ${invalid ? 'border-[rgba(224,104,95,0.5)]' : 'border-hairline'} ${className}`}
    >
      <input
        {...rest}
        className={`tnum w-full bg-transparent outline-none placeholder:text-faint
          ${display ? 'text-[34px] font-light tracking-[-0.02em]' : 'text-[16px]'}`}
      />
      {suffix && (
        <span className={`shrink-0 text-muted ${display ? 'text-[17px]' : 'text-[14px]'}`}>{suffix}</span>
      )}
    </div>
  );
}

export function FieldRow({ children }: { children: ReactNode }) {
  return <div className="mb-5">{children}</div>;
}

export function Note({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`mt-2 text-[12.5px] leading-snug text-faint ${className}`}>{children}</p>;
}

export function ErrorNote({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <p className={`mt-2 text-[12.5px] leading-snug text-[#E0685F] ${className}`}>{children}</p>
  );
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-[30px] w-[50px] shrink-0 rounded-full transition-colors duration-200
        ${checked ? 'bg-champagne' : 'bg-overlay'}`}
    >
      <span
        className={`absolute top-[3px] h-6 w-6 rounded-full bg-white transition-transform duration-200
          ${checked ? 'translate-x-[23px]' : 'translate-x-[3px]'}`}
        style={{ transitionTimingFunction: 'var(--ease-out)' }}
      />
    </button>
  );
}
