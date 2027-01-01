import { Icon } from './Icon';

interface Props {
  value: number;
  onChange: (v: number) => void;
  step: number;
  min?: number;
  max?: number;
  decimals?: number;
  suffix?: string;
  label: string;
  width?: number;
}

/**
 * Minus / value / plus. The value itself is an input, so a number far from the
 * current one is typed rather than tapped thirty times.
 */
export function Stepper({
  value, onChange, step, min = 0, max = 9999, decimals = 0, suffix, label, width = 52,
}: Props) {
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const show = (n: number) => (decimals > 0 ? String(Number(n.toFixed(decimals))) : String(Math.round(n)));

  return (
    <div className="flex items-center rounded-xl border border-hairline bg-raised">
      <button
        type="button"
        aria-label={`Decrease ${label}`}
        onClick={() => onChange(clamp(value - step))}
        className="grid h-11 w-9 shrink-0 place-items-center rounded-l-xl text-muted active:bg-overlay active:text-ink"
      >
        <Icon name="minus" size={15} strokeWidth={2} />
      </button>
      <div className="flex items-baseline justify-center" style={{ width }}>
        <input
          type="number"
          inputMode="decimal"
          aria-label={label}
          value={show(value)}
          onChange={(e) => {
            const n = Number(e.target.value.replace(',', '.'));
            if (Number.isFinite(n)) onChange(clamp(n));
            else if (e.target.value === '') onChange(min);
          }}
          onFocus={(e) => e.currentTarget.select()}
          className="tnum w-full bg-transparent text-center text-[15px] outline-none"
        />
        {suffix && <span className="-ml-0.5 shrink-0 pr-1 text-[10px] text-faint">{suffix}</span>}
      </div>
      <button
        type="button"
        aria-label={`Increase ${label}`}
        onClick={() => onChange(clamp(value + step))}
        className="grid h-11 w-9 shrink-0 place-items-center rounded-r-xl text-muted active:bg-overlay active:text-ink"
      >
        <Icon name="plus" size={15} strokeWidth={2} />
      </button>
    </div>
  );
}
