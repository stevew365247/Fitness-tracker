import { useMemo, useState } from 'react';
import { Card, SectionTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Empty } from '../components/ui/Empty';
import { Icon } from '../components/ui/Icon';
import { Ring } from '../components/ui/Ring';
import { Segmented } from '../components/ui/Segmented';
import { LineChart } from '../components/charts/LineChart';
import { WeightSheet } from '../sheets/WeightSheet';
import { TargetSheet } from '../sheets/TargetSheet';
import { useStore } from '../state/store';
import { addMonths, formatDay, formatRelativeDay, todayKey } from '../lib/date';
import { sortWeights, weightStats } from '../lib/stats';
import { formatDelta, formatWeight, toDisplay, unitLabel } from '../lib/units';

type Range = '1m' | '3m' | '6m' | '1y' | 'all';

const RANGES: { value: Range; label: string }[] = [
  { value: '1m', label: '1M' },
  { value: '3m', label: '3M' },
  { value: '6m', label: '6M' },
  { value: '1y', label: '1Y' },
  { value: 'all', label: 'All' },
];

function rangeStart(range: Range, today: string): string {
  switch (range) {
    case '1m': return addMonths(today, -1);
    case '3m': return addMonths(today, -3);
    case '6m': return addMonths(today, -6);
    case '1y': return addMonths(today, -12);
    case 'all': return '0000-01-01';
  }
}

export function Weight() {
  const { data } = useStore();
  const units = data.settings.units;
  const [range, setRange] = useState<Range>('3m');
  const [entrySheet, setEntrySheet] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [targetSheet, setTargetSheet] = useState(false);

  const today = todayKey();
  const sorted = useMemo(() => sortWeights(data.weights), [data.weights]);
  const stats = useMemo(() => weightStats(data.weights, data.settings), [data.weights, data.settings]);

  const inRange = useMemo(() => {
    const from = rangeStart(range, today);
    return sorted.filter((w) => w.date >= from);
  }, [sorted, range, today]);

  const chartPoints = useMemo(
    () => inRange.map((w) => ({ date: w.date, value: toDisplay(w.kg, units) })),
    [inRange, units],
  );

  if (sorted.length === 0) {
    return (
      <>
        <ScreenHeader onAdd={() => setEntrySheet(true)} />
        <div className="px-4">
          <Card>
            <Empty
              icon="scale"
              title="No weights yet"
              body="Record today&rsquo;s weight and your journey starts from there."
              action={<Button onClick={() => setEntrySheet(true)}>Record weight</Button>}
            />
          </Card>
        </div>
        <WeightSheet open={entrySheet} onClose={() => setEntrySheet(false)} />
      </>
    );
  }

  const target = data.settings.targetWeightKg;

  return (
    <>
      <ScreenHeader onAdd={() => setEntrySheet(true)} />

      <div className="space-y-3 px-4">
        {/* ---------- Headline ---------- */}
        <Card>
          <div className="flex items-start justify-between gap-5">
            <div>
              <div className="eyebrow mb-2">Current</div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-[42px] font-extralight leading-none tracking-[-0.04em]">
                  {formatWeight(stats.current!.kg, units)}
                </span>
                <span className="text-[14px] text-muted">{unitLabel(units)}</span>
              </div>
              <div className="mt-2 text-[12.5px] text-faint">
                {formatRelativeDay(stats.current!.date)}
              </div>
            </div>

            {target != null && stats.progress != null ? (
              <Ring
                progress={stats.progress}
                size={76}
                stroke={6}
                label={`${Math.round(stats.progress * 100)} per cent of the way to target`}
              >
                <span className="tnum text-[15px] font-light">
                  {Math.round(stats.progress * 100)}
                  <span className="text-[9px] text-muted">%</span>
                </span>
              </Ring>
            ) : (
              <button
                type="button"
                onClick={() => setTargetSheet(true)}
                className="flex items-center gap-1 rounded-full border border-hairline px-3 py-2 text-[12.5px] text-champagne active:bg-raised"
              >
                <Icon name="target" size={14} />
                Set target
              </button>
            )}
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2 border-t border-hairline pt-4">
            <Figure label="Start" value={formatWeight(stats.start!.kg, units)} />
            <Figure
              label="Change"
              value={sorted.length > 1 ? formatDelta(stats.changeKg, units) : '—'}
              accent={sorted.length > 1}
            />
            <Figure
              label="Target"
              value={target != null ? formatWeight(target, units) : 'Not set'}
              onClick={() => setTargetSheet(true)}
            />
          </div>
        </Card>

        {/* ---------- Chart ---------- */}
        <Card className="!px-2 !pb-2 !pt-5">
          <div className="mb-3 px-3">
            <Segmented options={RANGES} value={range} onChange={setRange} size="sm" />
          </div>
          {chartPoints.length === 0 ? (
            <p className="px-3 py-10 text-center text-[13px] text-faint">
              No entries in this period.
            </p>
          ) : (
            <>
              <LineChart
                points={chartPoints}
                target={target != null ? toDisplay(target, units) : null}
                format={(v) => v.toFixed(1)}
                unit={unitLabel(units)}
                height={196}
              />
              <p className="px-3 pb-1 pt-2 text-center text-[11.5px] text-faint">
                {chartPoints.length} {chartPoints.length === 1 ? 'entry' : 'entries'} · touch the
                chart to read a value
              </p>
            </>
          )}
        </Card>

        {/* ---------- Extremes and rate ---------- */}
        <div className="grid grid-cols-2 gap-3">
          <Card className="!p-4">
            <div className="eyebrow mb-2">Lowest</div>
            <div className="tnum text-[22px] font-light leading-none">
              {formatWeight(stats.lowest!.kg, units)}
              <span className="ml-1 text-[12px] text-muted">{unitLabel(units)}</span>
            </div>
            <div className="mt-1.5 text-[12px] text-faint">{formatDay(stats.lowest!.date)}</div>
          </Card>
          <Card className="!p-4">
            <div className="eyebrow mb-2">Highest</div>
            <div className="tnum text-[22px] font-light leading-none">
              {formatWeight(stats.highest!.kg, units)}
              <span className="ml-1 text-[12px] text-muted">{unitLabel(units)}</span>
            </div>
            <div className="mt-1.5 text-[12px] text-faint">{formatDay(stats.highest!.date)}</div>
          </Card>
        </div>

        {stats.weeklyRateKg != null && (
          <Card className="!p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="eyebrow mb-1.5">Recent pace</div>
                <div className="tnum text-[20px] font-light leading-none">
                  {formatDelta(stats.weeklyRateKg, units)}
                  <span className="ml-1 text-[12px] text-muted">{unitLabel(units)} / week</span>
                </div>
              </div>
              <div className="max-w-[44%] text-right text-[11.5px] leading-snug text-faint">
                Average over the last four weeks
              </div>
            </div>
          </Card>
        )}

        {/* ---------- History ---------- */}
        <SectionTitle>History</SectionTitle>
        <Card className="!p-0">
          <ul>
            {[...sorted].reverse().map((entry, i, arr) => {
              const prev = arr[i + 1];
              const delta = prev ? entry.kg - prev.kg : null;
              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    onClick={() => setEditId(entry.id)}
                    className="flex w-full items-center gap-3 px-5 py-3.5 text-left active:bg-raised"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[14.5px]">{formatDay(entry.date)}</div>
                      {entry.note && (
                        <div className="truncate text-[12px] text-faint">{entry.note}</div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="tnum text-[15.5px] font-light">
                        {formatWeight(entry.kg, units)}
                        <span className="ml-0.5 text-[11px] text-muted">{unitLabel(units)}</span>
                      </div>
                      {delta != null && (
                        <div className="tnum text-[11.5px] text-faint">
                          {formatDelta(delta, units)}
                        </div>
                      )}
                    </div>
                    <Icon name="chevron-right" size={15} className="shrink-0 text-faint" />
                  </button>
                  {i < arr.length - 1 && <div className="ml-5 h-px bg-hairline" />}
                </li>
              );
            })}
          </ul>
        </Card>

        <p className="px-2 pb-1 pt-1 text-center text-[11.5px] text-faint">
          Tap any entry to edit or delete it.
        </p>
      </div>

      <WeightSheet open={entrySheet} onClose={() => setEntrySheet(false)} />
      <WeightSheet
        open={editId != null}
        entryId={editId ?? undefined}
        onClose={() => setEditId(null)}
      />
      <TargetSheet open={targetSheet} onClose={() => setTargetSheet(false)} />
    </>
  );
}

function ScreenHeader({ onAdd }: { onAdd: () => void }) {
  return (
    <header className="flex items-center justify-between gap-4 px-5 pb-5 pt-2">
      <h1 className="text-[27px] font-light tracking-[-0.025em]">Weight</h1>
      <button
        type="button"
        onClick={onAdd}
        aria-label="Record weight"
        className="grid h-11 w-11 place-items-center rounded-full bg-champagne text-[#0A0A0B] transition-transform duration-150 active:scale-95"
      >
        <Icon name="plus" size={21} strokeWidth={2} />
      </button>
    </header>
  );
}

function Figure({
  label, value, accent, onClick,
}: { label: string; value: string; accent?: boolean; onClick?: () => void }) {
  const body = (
    <>
      <div className="eyebrow mb-1">{label}</div>
      <div className={`tnum text-[16px] font-light ${accent ? 'text-champagne' : 'text-ink'}`}>
        {value}
      </div>
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="text-center active:opacity-60">
        {body}
      </button>
    );
  }
  return <div className="text-center">{body}</div>;
}
