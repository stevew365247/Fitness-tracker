import { useMemo, useRef, useState } from 'react';
import { daysBetween, formatDay, formatDayCompact, type DayKey } from '../../lib/date';
import { monotonePath, niceTicks } from '../../lib/chart';

export interface LinePoint {
  date: DayKey;
  value: number;
}

interface Props {
  points: LinePoint[];
  /** Optional reference line — drawn dashed, in the secondary ink, never a series colour. */
  target?: number | null;
  targetLabel?: string;
  /** Formats a value for the axis and the tooltip. */
  format: (v: number) => string;
  unit?: string;
  height?: number;
  /** How many x-axis labels to attempt. */
  xTicks?: number;
}

const PAD_TOP = 18;
const PAD_BOTTOM = 24;
const PAD_LEFT = 38;
const PAD_RIGHT = 14;

export function LineChart({
  points, target, targetLabel, format, unit, height = 190, xTicks = 4,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [width, setWidth] = useState(340);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Measure once the element exists, and on resize.
  useMemo(() => {
    if (typeof ResizeObserver === 'undefined') return;
    queueMicrotask(() => {
      const el = wrapRef.current;
      if (!el) return;
      setWidth(el.clientWidth);
      const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
      ro.observe(el);
    });
  }, []);

  const geom = useMemo(() => {
    if (points.length === 0) return null;
    const sorted = [...points].sort((a, b) => (a.date < b.date ? -1 : 1));
    const first = sorted[0].date;
    const lastDay = daysBetween(first, sorted[sorted.length - 1].date);
    const spanDays = Math.max(1, lastDay);

    const values = sorted.map((p) => p.value);
    let min = Math.min(...values);
    let max = Math.max(...values);
    if (target != null) {
      min = Math.min(min, target);
      max = Math.max(max, target);
    }
    if (min === max) {
      min -= 1;
      max += 1;
    }
    const pad = (max - min) * 0.12;
    min -= pad;
    max += pad;

    const innerW = Math.max(10, width - PAD_LEFT - PAD_RIGHT);
    const innerH = height - PAD_TOP - PAD_BOTTOM;
    const x = (d: DayKey) =>
      PAD_LEFT + (sorted.length === 1 ? innerW : (daysBetween(first, d) / spanDays) * innerW);
    const y = (v: number) => PAD_TOP + innerH - ((v - min) / (max - min)) * innerH;

    const screen = sorted.map((p) => ({ x: x(p.date), y: y(p.value) }));
    const path = monotonePath(screen);
    const areaPath =
      screen.length > 1
        ? `${path} L ${screen[screen.length - 1].x} ${PAD_TOP + innerH} L ${screen[0].x} ${PAD_TOP + innerH} Z`
        : '';

    const yTickValues = niceTicks(min + pad * 0.35, max - pad * 0.35, 4);

    // Evenly spaced date labels, always including the first and last.
    const labelIdx = new Set<number>([0, sorted.length - 1]);
    if (sorted.length > 2) {
      for (let i = 1; i < xTicks - 1; i++) {
        labelIdx.add(Math.round((i / (xTicks - 1)) * (sorted.length - 1)));
      }
    }

    return { sorted, screen, path, areaPath, x, y, min, max, innerH, innerW, yTickValues, labelIdx };
  }, [points, target, width, height, xTicks]);

  if (!geom) return null;

  const { sorted, screen, path, areaPath, y, innerH, innerW, yTickValues, labelIdx } = geom;
  const last = screen[screen.length - 1];
  const activePoint = active != null ? sorted[active] : null;
  const activeScreen = active != null ? screen[active] : null;

  function handlePointer(clientX: number) {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const px = clientX - rect.left;
    let nearest = 0;
    let best = Infinity;
    screen.forEach((p, i) => {
      const d = Math.abs(p.x - px);
      if (d < best) {
        best = d;
        nearest = i;
      }
    });
    setActive(nearest);
  }

  const tooltipLeft = activeScreen
    ? Math.min(Math.max(activeScreen.x, 52), width - 52)
    : 0;

  return (
    <div ref={wrapRef} className="relative w-full select-none" style={{ height }}>
      <svg
        ref={svgRef}
        width={width}
        height={height}
        className="block touch-none"
        role="img"
        aria-label={`Chart of ${sorted.length} entries from ${formatDay(sorted[0].date)} to ${formatDay(sorted[sorted.length - 1].date)}. The list below gives every value.`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          handlePointer(e.clientX);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'mouse') handlePointer(e.clientX);
        }}
        onPointerUp={() => setActive(null)}
        onPointerLeave={() => setActive(null)}
      >
        <defs>
          <linearGradient id="weight-wash" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-champagne)" stopOpacity="0.14" />
            <stop offset="100%" stopColor="var(--color-champagne)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Gridlines — recessive, hairline, solid */}
        {yTickValues.map((v) => (
          <g key={v}>
            <line
              x1={PAD_LEFT} x2={PAD_LEFT + innerW} y1={y(v)} y2={y(v)}
              stroke="rgba(255,255,255,0.055)" strokeWidth="1"
            />
            <text
              x={PAD_LEFT - 8} y={y(v) + 3.5} textAnchor="end"
              className="tnum fill-[#5A5A5F] text-[10px]"
            >
              {format(v)}
            </text>
          </g>
        ))}

        {areaPath && <path d={areaPath} fill="url(#weight-wash)" />}

        {/* Reference line for the target */}
        {target != null && target >= geom.min && target <= geom.max && (
          <>
            <line
              x1={PAD_LEFT} x2={PAD_LEFT + innerW} y1={y(target)} y2={y(target)}
              stroke="var(--color-muted)" strokeWidth="1.5" strokeDasharray="6 4"
            />
            <text
              x={PAD_LEFT + innerW} y={y(target) - 7} textAnchor="end"
              className="tnum fill-[#8E8E93] text-[10px]"
            >
              {targetLabel ?? `Target ${format(target)}`}
            </text>
          </>
        )}

        <path d={path} fill="none" stroke="var(--color-champagne)" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" />

        {/* End marker, ringed in the surface colour so it stays legible */}
        <circle cx={last.x} cy={last.y} r="5" fill="var(--color-champagne)"
                stroke="var(--color-surface)" strokeWidth="2" />

        {/* Crosshair */}
        {activeScreen && (
          <>
            <line
              x1={activeScreen.x} x2={activeScreen.x} y1={PAD_TOP} y2={PAD_TOP + innerH}
              stroke="rgba(255,255,255,0.22)" strokeWidth="1"
            />
            <circle cx={activeScreen.x} cy={activeScreen.y} r="5.5"
                    fill="var(--color-champagne)" stroke="var(--color-surface)" strokeWidth="2" />
          </>
        )}

        {/* X-axis labels */}
        {sorted.map((p, i) =>
          labelIdx.has(i) ? (
            <text
              key={p.date}
              x={Math.min(Math.max(screen[i].x, PAD_LEFT + 14), PAD_LEFT + innerW - 14)}
              y={height - 6}
              textAnchor="middle"
              className="fill-[#5A5A5F] text-[10px]"
            >
              {formatDayCompact(p.date)}
            </text>
          ) : null,
        )}
      </svg>

      {activePoint && (
        <div
          className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-xl border border-hairline-strong bg-overlay px-2.5 py-1.5 text-center shadow-[0_6px_20px_rgba(0,0,0,0.5)]"
          style={{ left: tooltipLeft }}
        >
          <div className="tnum text-[14px] font-medium leading-tight">
            {format(activePoint.value)}
            {unit && <span className="ml-0.5 text-[10px] text-muted">{unit}</span>}
          </div>
          <div className="text-[10px] text-faint">{formatDay(activePoint.date)}</div>
        </div>
      )}
    </div>
  );
}
