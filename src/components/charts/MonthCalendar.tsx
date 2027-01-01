import { Icon } from '../ui/Icon';
import {
  addMonths, formatMonthLong, monthKeys, parseKey, startOfMonth, type DayKey,
} from '../../lib/date';

interface Props {
  /** Any day in the month being shown. */
  month: DayKey;
  onMonthChange: (month: DayKey) => void;
  /** 0–1 per day. Missing days read as zero. */
  completion: Map<DayKey, number>;
  today: DayKey;
  /** The earliest day with any data, so the back arrow stops there. */
  earliest?: DayKey;
  onSelectDay?: (day: DayKey) => void;
  selected?: DayKey;
}

/**
 * A month grid shaded by completion. One hue at increasing strength — a
 * sequential ramp, so more ink always means more done.
 */
export function MonthCalendar({
  month, onMonthChange, completion, today, earliest, onSelectDay, selected,
}: Props) {
  const days = monthKeys(month);
  const first = startOfMonth(month);
  // Monday-start grid: how many blanks before the 1st.
  const lead = (parseKey(first).getDay() + 6) % 7;

  const canGoBack = !earliest || startOfMonth(month) > startOfMonth(earliest);
  const canGoForward = startOfMonth(month) < startOfMonth(today);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onMonthChange(addMonths(month, -1))}
          disabled={!canGoBack}
          aria-label="Previous month"
          className="grid h-9 w-9 place-items-center rounded-full text-muted disabled:opacity-25 active:bg-raised active:text-ink"
        >
          <Icon name="chevron-left" size={18} />
        </button>
        <span className="text-[14px] font-medium tracking-[-0.01em]">{formatMonthLong(month)}</span>
        <button
          type="button"
          onClick={() => onMonthChange(addMonths(month, 1))}
          disabled={!canGoForward}
          aria-label="Next month"
          className="grid h-9 w-9 place-items-center rounded-full text-muted disabled:opacity-25 active:bg-raised active:text-ink"
        >
          <Icon name="chevron-right" size={18} />
        </button>
      </div>

      <div className="mb-2 grid grid-cols-7 gap-1.5">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <div key={i} className="text-center text-[10px] text-faint">{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: lead }, (_, i) => <div key={`lead-${i}`} />)}
        {days.map((d) => {
          const value = completion.get(d) ?? 0;
          const future = d > today;
          const isToday = d === today;
          const isSelected = d === selected;
          const Tag = onSelectDay && !future ? 'button' : 'div';
          return (
            <Tag
              key={d}
              {...(Tag === 'button'
                ? {
                    type: 'button' as const,
                    onClick: () => onSelectDay?.(d),
                    'aria-label': `${d}, ${Math.round(value * 100)} per cent complete`,
                  }
                : {})}
              className={`relative grid aspect-square place-items-center rounded-[8px] text-[11px] transition-colors duration-200 ${
                future ? 'text-faint/50' : value > 0.55 ? 'text-[#0A0A0B]' : 'text-muted'
              } ${isSelected ? 'ring-1 ring-champagne' : ''}`}
              style={{
                background: future
                  ? 'transparent'
                  : value > 0
                    ? `rgba(201, 169, 97, ${0.18 + value * 0.82})`
                    : 'rgba(255,255,255,0.045)',
              }}
            >
              <span className="tnum">{parseKey(d).getDate()}</span>
              {isToday && (
                <span className="absolute bottom-[3px] h-[3px] w-[3px] rounded-full bg-champagne" />
              )}
            </Tag>
          );
        })}
      </div>
    </div>
  );
}
