interface Props<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: 'sm' | 'md';
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className = '',
  size = 'md',
}: Props<T>) {
  const pad = size === 'sm' ? 'h-8 text-[12px]' : 'h-10 text-[13px]';
  return (
    <div
      role="tablist"
      className={`flex gap-1 rounded-xl border border-hairline bg-surface p-1 ${className}`}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`flex-1 rounded-[9px] px-2 font-medium transition-colors duration-150 ${pad}
              ${active ? 'bg-overlay text-ink' : 'text-muted active:text-ink'}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
