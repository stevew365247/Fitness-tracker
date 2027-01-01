import { useMemo } from 'react';
import { LineChart } from '../components/charts/LineChart';
import { Card, SectionTitle } from '../components/ui/Card';
import { Empty } from '../components/ui/Empty';
import { Icon, type IconName } from '../components/ui/Icon';
import { Ring } from '../components/ui/Ring';
import { useStore } from '../state/store';
import { useNow } from '../lib/hooks';
import { ACHIEVEMENTS, achievementById } from '../lib/achievements';
import {
  addMonths, formatDay, formatMonthLong, startOfMonth, todayKey,
} from '../lib/date';
import {
  bestHabitStreak, completionRate, gymConsistency, monthSummary,
  personalRecords, quitStats, sortWeights, weightStats,
} from '../lib/stats';
import { formatDelta, formatWeight, toDisplay, unitLabel } from '../lib/units';

export function Progress({ onOpenAchievements }: { onOpenAchievements: () => void }) {
  const { data } = useStore();
  const now = useNow(30_000);
  const units = data.settings.units;
  const today = todayKey();

  const hasAnything =
    data.weights.length > 0 ||
    data.workouts.length > 0 ||
    data.habits.length > 0 ||
    data.quits.some((q) => q.enabled);

  const wStats = useMemo(() => weightStats(data.weights, data.settings), [data.weights, data.settings]);
  const records = useMemo(() => personalRecords(data.sets, data.workouts), [data.sets, data.workouts]);
  const consistency = useMemo(
    () => gymConsistency(data.workouts, data.settings.weeklyWorkoutGoal, now),
    [data.workouts, data.settings.weeklyWorkoutGoal, now],
  );

  // Compare the same span of each month, so the 1st does not read as a collapse.
  const dayOfMonth = Number(today.slice(8, 10));
  const thisMonth = useMemo(
    () => monthSummary(data, startOfMonth(today), dayOfMonth, now),
    [data, today, dayOfMonth, now],
  );
  const lastMonth = useMemo(
    () => monthSummary(data, addMonths(startOfMonth(today), -1), dayOfMonth, now),
    [data, today, dayOfMonth, now],
  );

  const activeHabits = useMemo(() => data.habits.filter((h) => !h.archived), [data.habits]);
  const habit30 = useMemo(
    () => completionRate(activeHabits, data.habitLogs, addMonths(today, -1), today),
    [activeHabits, data.habitLogs, today],
  );
  const bestStreak = useMemo(
    () => activeHabits.reduce((b, h) => Math.max(b, bestHabitStreak(h, data.habitLogs)), 0),
    [activeHabits, data.habitLogs],
  );

  const recentWeights = useMemo(() => {
    const from = addMonths(today, -3);
    return sortWeights(data.weights)
      .filter((w) => w.date >= from)
      .map((w) => ({ date: w.date, value: toDisplay(w.kg, units) }));
  }, [data.weights, today, units]);

  const latestAchievements = useMemo(
    () => [...data.achievements].sort((a, b) => (a.unlockedAt < b.unlockedAt ? 1 : -1)).slice(0, 3),
    [data.achievements],
  );

  if (!hasAnything) {
    return (
      <>
        <Header />
        <div className="px-4">
          <Card>
            <Empty
              icon="chart"
              title="Nothing to show yet"
              body="Record a weight, log a workout or tick off a habit, and your progress gathers here."
            />
          </Card>
        </div>
      </>
    );
  }

  return (
    <>
      <Header />

      <div className="space-y-3 px-4">
        {/* ---------- Month on month ---------- */}
        <SectionTitle>This month against last</SectionTitle>
        <Card>
          <div className="mb-4 flex items-baseline justify-between">
            <span className="text-[14px]">{formatMonthLong(thisMonth.month)}</span>
            <span className="text-[11.5px] text-faint">
              vs {formatMonthLong(lastMonth.month).split(' ')[0]}
            </span>
          </div>
          <ul className="space-y-3.5">
            <CompareRow
              label="Workouts"
              now={thisMonth.workouts}
              before={lastMonth.workouts}
              format={(v) => String(v)}
            />
            <CompareRow
              label="Sets logged"
              now={thisMonth.sets}
              before={lastMonth.sets}
              format={(v) => v.toLocaleString('en-GB')}
            />
            <CompareRow
              label="Volume lifted"
              now={Math.round(thisMonth.volumeKg)}
              before={Math.round(lastMonth.volumeKg)}
              format={(v) => `${v.toLocaleString('en-GB')} kg`}
            />
            <CompareRow
              label="Habits complete"
              now={Math.round(thisMonth.habitCompletion * 100)}
              before={Math.round(lastMonth.habitCompletion * 100)}
              format={(v) => `${v}%`}
            />
            {(thisMonth.weightChangeKg != null || lastMonth.weightChangeKg != null) && (
              <CompareRow
                label="Weight change"
                now={thisMonth.weightChangeKg}
                before={lastMonth.weightChangeKg}
                format={(v) => `${formatDelta(v, units)} ${unitLabel(units)}`}
                neutral
              />
            )}
          </ul>
          <p className="mt-4 border-t border-hairline pt-3 text-[11px] leading-relaxed text-faint">
            {dayOfMonth === 1
              ? 'Both figures cover the first day of the month.'
              : `Both figures cover the first ${dayOfMonth} days of the month, so the comparison is like for like.`}
          </p>
        </Card>

        {/* ---------- Weight ---------- */}
        {wStats.current && (
          <>
            <SectionTitle>Weight journey</SectionTitle>
            <Card className="!px-2 !pb-3 !pt-5">
              <div className="mb-3 flex items-end justify-between px-3">
                <div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-[28px] font-light leading-none tracking-[-0.03em]">
                      {formatWeight(wStats.current.kg, units)}
                    </span>
                    <span className="text-[12px] text-muted">{unitLabel(units)}</span>
                  </div>
                  <div className="mt-1.5 text-[11.5px] text-faint">
                    {wStats.count > 1
                      ? `${formatDelta(wStats.changeKg, units)} ${unitLabel(units)} since ${formatDay(wStats.start!.date)}`
                      : 'First entry recorded'}
                  </div>
                </div>
                {wStats.progress != null && (
                  <Ring progress={wStats.progress} size={50} stroke={4}>
                    <span className="tnum text-[12px] font-light">
                      {Math.round(wStats.progress * 100)}
                    </span>
                  </Ring>
                )}
              </div>
              {recentWeights.length > 1 && (
                <LineChart
                  points={recentWeights}
                  target={data.settings.targetWeightKg != null
                    ? toDisplay(data.settings.targetWeightKg, units)
                    : null}
                  format={(v) => v.toFixed(1)}
                  unit={unitLabel(units)}
                  height={150}
                  xTicks={3}
                />
              )}
              <p className="px-3 pt-1 text-center text-[11px] text-faint">Last three months</p>
            </Card>
          </>
        )}

        {/* ---------- Gym ---------- */}
        {data.workouts.length > 0 && (
          <>
            <SectionTitle>Gym</SectionTitle>
            <div className="grid grid-cols-2 gap-3">
              <StatCard
                icon="dumbbell"
                label="Workouts"
                value={String(data.workouts.length)}
                detail="Logged in total"
              />
              <StatCard
                icon="calendar"
                label="Consistency"
                value={consistency.perWeek.toFixed(1)}
                detail={`a week against a goal of ${data.settings.weeklyWorkoutGoal}`}
              />
              <StatCard
                icon="trophy"
                label="Records"
                value={String(records.length)}
                detail="Exercises with a best set"
              />
              <StatCard
                icon="chart"
                label="Sets"
                value={data.sets.length.toLocaleString('en-GB')}
                detail="Recorded across all sessions"
              />
            </div>
          </>
        )}

        {/* ---------- Quitting ---------- */}
        {data.quits.some((q) => q.enabled) && (
          <>
            <SectionTitle>Free from</SectionTitle>
            <div className="grid grid-cols-2 gap-3">
              {data.quits
                .filter((q) => q.enabled)
                .map((q) => {
                  const s = quitStats(q, now);
                  return (
                    <StatCard
                      key={q.id}
                      icon={q.id === 'smoking' ? 'smoke' : 'glass'}
                      label={q.id === 'smoking' ? 'Smoke-free' : 'Alcohol-free'}
                      value={String(s.days)}
                      detail={`days · best ${s.bestDays}`}
                      accent
                    />
                  );
                })}
            </div>
          </>
        )}

        {/* ---------- Habits ---------- */}
        {activeHabits.length > 0 && (
          <>
            <SectionTitle>Habits</SectionTitle>
            <div className="grid grid-cols-2 gap-3">
              <StatCard
                icon="check-circle"
                label="Last 30 days"
                value={`${Math.round(habit30 * 100)}%`}
                detail="Average completion"
              />
              <StatCard
                icon="flame"
                label="Best streak"
                value={String(bestStreak)}
                detail="Consecutive days"
              />
            </div>
          </>
        )}

        {/* ---------- Achievements ---------- */}
        <SectionTitle
          action={
            <button
              type="button"
              onClick={onOpenAchievements}
              className="text-[12.5px] font-medium text-champagne active:opacity-60"
            >
              All {ACHIEVEMENTS.length}
            </button>
          }
        >
          Achievements
        </SectionTitle>
        <Card className="!p-0">
          {latestAchievements.length === 0 ? (
            <button
              type="button"
              onClick={onOpenAchievements}
              className="flex w-full items-center gap-3 px-5 py-4 text-left active:bg-raised"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-hairline bg-raised text-faint">
                <Icon name="lock" size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[14.5px] text-muted">None earned yet</div>
                <div className="text-[11.5px] text-faint">
                  See what is in reach
                </div>
              </div>
              <Icon name="chevron-right" size={16} className="shrink-0 text-faint" />
            </button>
          ) : (
            <ul>
              {latestAchievements.map((a, i) => {
                const def = achievementById(a.id);
                if (!def) return null;
                return (
                  <li key={a.id}>
                    <button
                      type="button"
                      onClick={onOpenAchievements}
                      className="flex w-full items-center gap-3.5 px-5 py-3.5 text-left active:bg-raised"
                    >
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-[rgba(201,169,97,0.3)] bg-champagne-wash text-champagne">
                        <Icon name={def.icon} size={17} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14.5px]">{def.title}</div>
                        <div className="truncate text-[11.5px] text-faint">
                          Earned {formatDay(a.unlockedAt.slice(0, 10))}
                        </div>
                      </div>
                      <Icon name="chevron-right" size={16} className="shrink-0 text-faint" />
                    </button>
                    {i < latestAchievements.length - 1 && <div className="ml-[68px] h-px bg-hairline" />}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <p className="px-2 pb-1 pt-1 text-center text-[11px] leading-relaxed text-faint">
          Every figure here is counted from what you have recorded. None of it is a
          health measurement.
        </p>
      </div>
    </>
  );
}

function Header() {
  return (
    <header className="px-5 pb-5 pt-2">
      <h1 className="text-[27px] font-light tracking-[-0.025em]">Progress</h1>
    </header>
  );
}

function CompareRow({
  label, now, before, format, neutral,
}: {
  label: string;
  now: number | null;
  before: number | null;
  format: (v: number) => string;
  /** No direction is "better" — weight change, where up or down depends on the goal. */
  neutral?: boolean;
}) {
  const diff = now != null && before != null ? now - before : null;
  return (
    <li className="flex items-baseline justify-between gap-3">
      <span className="text-[13.5px] text-muted">{label}</span>
      <span className="flex items-baseline gap-2">
        <span className="tnum text-[15px]">{now != null ? format(now) : '—'}</span>
        {diff != null && diff !== 0 && !neutral && (
          <span className={`tnum text-[11.5px] ${diff > 0 ? 'text-champagne' : 'text-faint'}`}>
            {diff > 0 ? '+' : '−'}
            {format(Math.abs(diff)).replace('−', '')}
          </span>
        )}
      </span>
    </li>
  );
}

function StatCard({
  icon, label, value, detail, accent,
}: {
  icon: IconName;
  label: string;
  value: string;
  detail: string;
  accent?: boolean;
}) {
  return (
    <div className="card p-4">
      <div className={`mb-3 ${accent ? 'text-champagne' : 'text-champagne-dim'}`}>
        <Icon name={icon} size={18} />
      </div>
      <div className="eyebrow mb-1.5">{label}</div>
      <div className="tnum text-[24px] font-light leading-none tracking-[-0.03em]">{value}</div>
      <div className="mt-1.5 text-[11px] leading-snug text-faint">{detail}</div>
    </div>
  );
}
