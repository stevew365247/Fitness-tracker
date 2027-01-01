import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: ReactNode;
  unit?: string;
  detail?: ReactNode;
  tone?: 'default' | 'accent';
}

/** label · value · optional detail. The quiet workhorse of the dashboard. */
export function StatTile({ label, value, unit, detail, tone = 'default' }: Props) {
  return (
    <div>
      <div className="eyebrow mb-1.5">{label}</div>
      <div className="flex items-baseline gap-1">
        <span
          className={`text-[26px] font-light leading-none tracking-[-0.03em] ${
            tone === 'accent' ? 'text-champagne' : 'text-ink'
          }`}
        >
          {value}
        </span>
        {unit && <span className="text-[13px] text-muted">{unit}</span>}
      </div>
      {detail && <div className="mt-1.5 text-[12.5px] leading-snug text-faint">{detail}</div>}
    </div>
  );
}
