interface Bar {
  label: string;
  value: number;
  /** Highlights the current period. */
  current?: boolean;
}

interface Props {
  bars: Bar[];
  /** Optional dashed reference line, e.g. a weekly goal. */
  goal?: number | null;
  goalLabel?: string;
  height?: number;
}

/**
 * Columns from a single baseline. One series, so no legend: the card's own
 * heading says what is plotted.
 */
export function BarChart({ bars, goal, goalLabel, height = 130 }: Props) {
  const max = Math.max(1, ...bars.map((b) => b.value), goal ?? 0);
  const plotH = height - 22;

  return (
    <div className="w-full">
      <div className="relative flex items-end gap-1.5" style={{ height: plotH }}>
        {goal != null && goal > 0 && (
          <div
            className="pointer-events-none absolute inset-x-0 flex items-center"
            style={{ bottom: (goal / max) * plotH }}
            aria-hidden="true"
          >
            <div className="h-0 w-full border-t-[1.5px] border-dashed border-muted/70" />
          </div>
        )}

        {bars.map((b, i) => {
          const h = (b.value / max) * plotH;
          return (
            // Bars are capped rather than filling the slot; the leftover is air.
            <div key={i} className="flex h-full flex-1 items-end justify-center">
              <div
                className={`w-full max-w-[24px] rounded-t-[4px] transition-[height] duration-500 ${
                  b.value === 0
                    ? 'bg-[rgba(255,255,255,0.05)]'
                    : b.current
                      ? 'bg-champagne'
                      : 'bg-champagne-dim'
                }`}
                style={{ height: Math.max(b.value === 0 ? 3 : 6, h) }}
                title={`${b.label}: ${b.value}`}
              />
            </div>
          );
        })}
      </div>

      <div className="mt-2 flex gap-1.5">
        {bars.map((b, i) => (
          <div
            key={i}
            className={`flex-1 text-center text-[10px] ${b.current ? 'text-ink' : 'text-faint'}`}
          >
            {b.label}
          </div>
        ))}
      </div>

      {goal != null && goal > 0 && goalLabel && (
        <p className="mt-2 text-center text-[11px] text-faint">{goalLabel}</p>
      )}
    </div>
  );
}
