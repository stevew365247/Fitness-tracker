import { useMemo, useState } from 'react';
import { BarChart } from '../components/charts/BarChart';
import { Button } from '../components/ui/Button';
import { Card, SectionTitle } from '../components/ui/Card';
import { Empty } from '../components/ui/Empty';
import { Icon } from '../components/ui/Icon';
import { Ring } from '../components/ui/Ring';
import { useToast } from '../components/ui/Toast';
import { useStore } from '../state/store';
import {
  formatDay, formatMonthShort, formatRelativeDay, parseKey, todayKey, weekKeys,
} from '../lib/date';
import {
  gymConsistency, personalRecords, totalVolumeKg, weeklyWorkoutCounts, workoutsInWeek,
} from '../lib/stats';

interface Props {
  onLog: (opts?: { workoutId?: string; templateId?: string }) => void;
  onOpenRecords: () => void;
}

export function Gym({ onLog, onOpenRecords }: Props) {
  const { data, setSettings, deleteTemplate } = useStore();
  const { toast } = useToast();
  const [manageTemplates, setManageTemplates] = useState(false);

  const today = todayKey();
  const goal = data.settings.weeklyWorkoutGoal;

  const thisWeek = useMemo(() => workoutsInWeek(data.workouts, today), [data.workouts, today]);
  const days = weekKeys(today);
  const trained = useMemo(() => new Set(thisWeek.map((w) => w.date)), [thisWeek]);
  const consistency = useMemo(
    () => gymConsistency(data.workouts, goal, parseKey(today)),
    [data.workouts, goal, today],
  );
  const weekly = useMemo(() => weeklyWorkoutCounts(data.workouts, 8), [data.workouts]);
  const records = useMemo(() => personalRecords(data.sets, data.workouts), [data.sets, data.workouts]);

  const recent = useMemo(
    () => [...data.workouts].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)).slice(0, 12),
    [data.workouts],
  );

  const setsByWorkout = useMemo(() => {
    const map = new Map<string, typeof data.sets>();
    for (const s of data.sets) {
      const list = map.get(s.workoutId) ?? [];
      list.push(s);
      map.set(s.workoutId, list);
    }
    return map;
  }, [data.sets]);

  return (
    <>
      <header className="flex items-center justify-between gap-4 px-5 pb-5 pt-2">
        <h1 className="text-[27px] font-light tracking-[-0.025em]">Gym</h1>
        <button
          type="button"
          onClick={() => onLog()}
          aria-label="Log workout"
          className="grid h-11 w-11 place-items-center rounded-full bg-champagne text-[#0A0A0B] transition-transform duration-150 active:scale-95"
        >
          <Icon name="plus" size={21} strokeWidth={2} />
        </button>
      </header>

      <div className="space-y-3 px-4">
        {/* ---------- This week ---------- */}
        <Card>
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <div className="eyebrow mb-1.5">This week</div>
              <div className="flex items-baseline gap-1.5">
                <span className="tnum text-[30px] font-light leading-none tracking-[-0.03em]">
                  {thisWeek.length}
                </span>
                <span className="text-[13px] text-muted">of {goal} workouts</span>
              </div>
            </div>
            <Ring
              progress={goal > 0 ? thisWeek.length / goal : 0}
              size={58}
              stroke={5}
              label={`${thisWeek.length} of ${goal} workouts this week`}
            >
              <Icon name="dumbbell" size={18} className="text-champagne" />
            </Ring>
          </div>

          <div className="flex gap-1.5">
            {days.map((d, i) => {
              const isTrained = trained.has(d);
              const isToday = d === today;
              const isFuture = d > today;
              return (
                <div key={d} className="flex flex-1 flex-col items-center gap-1.5">
                  <div
                    className={`h-[36px] w-full rounded-[7px] border transition-colors duration-200 ${
                      isTrained
                        ? 'border-transparent bg-champagne'
                        : isFuture
                          ? 'border-hairline bg-transparent'
                          : 'border-transparent bg-raised'
                    } ${isToday && !isTrained ? '!border-[rgba(201,169,97,0.4)]' : ''}`}
                  />
                  <span className={`text-[10px] ${isToday ? 'text-ink' : 'text-faint'}`}>
                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'][i]}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-hairline pt-3.5">
            <span className="text-[12.5px] text-faint">
              {data.workouts.length === 0
                ? 'No workouts logged yet'
                : `${consistency.perWeek.toFixed(1)} per week over four weeks`}
            </span>
            <WeeklyGoalPicker
              value={goal}
              onChange={(v) => {
                void setSettings({ weeklyWorkoutGoal: v });
                toast(`Weekly goal set to ${v}`);
              }}
            />
          </div>
        </Card>

        {/* ---------- Start ---------- */}
        <Button full onClick={() => onLog()}>
          <Icon name="plus" size={18} strokeWidth={2} />
          Start a workout
        </Button>

        {/* ---------- Templates ---------- */}
        {data.templates.length > 0 && (
          <>
            <SectionTitle
              action={
                <button
                  type="button"
                  onClick={() => setManageTemplates((m) => !m)}
                  className="text-[12.5px] font-medium text-champagne active:opacity-60"
                >
                  {manageTemplates ? 'Done' : 'Edit'}
                </button>
              }
            >
              Templates
            </SectionTitle>
            <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 no-scrollbar">
              {data.templates.map((t) => (
                <div key={t.id} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => !manageTemplates && onLog({ templateId: t.id })}
                    className="card min-w-[150px] p-4 text-left transition-transform duration-150 active:scale-[0.97] active:bg-raised"
                  >
                    <div className="mb-2 text-champagne">
                      <Icon name="dumbbell" size={17} />
                    </div>
                    <div className="truncate text-[14.5px] font-medium">{t.name}</div>
                    <div className="truncate text-[11.5px] text-faint">
                      {t.exercises.length} {t.exercises.length === 1 ? 'exercise' : 'exercises'}
                    </div>
                  </button>
                  {manageTemplates && (
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteTemplate(t.id);
                        toast('Template removed', { icon: 'trash' });
                      }}
                      aria-label={`Delete template ${t.name}`}
                      className="absolute -right-1.5 -top-1.5 grid h-7 w-7 place-items-center rounded-full border border-hairline-strong bg-overlay text-[#E0685F]"
                    >
                      <Icon name="close" size={13} strokeWidth={2.2} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {/* ---------- Frequency ---------- */}
        {data.workouts.length > 0 && (
          <>
            <SectionTitle>Workouts a week</SectionTitle>
            <Card>
              <BarChart
                bars={weekly.map((w, i) => ({
                  label: i === weekly.length - 1 ? 'Now' : formatMonthShort(w.weekStart) === formatMonthShort(weekly[Math.max(0, i - 1)].weekStart) && i !== 0
                    ? String(parseKey(w.weekStart).getDate())
                    : `${parseKey(w.weekStart).getDate()} ${formatMonthShort(w.weekStart)}`,
                  value: w.count,
                  current: i === weekly.length - 1,
                }))}
                goal={goal}
                goalLabel={`Dashed line marks your goal of ${goal} a week`}
              />
            </Card>
          </>
        )}

        {/* ---------- Records ---------- */}
        {records.length > 0 && (
          <>
            <SectionTitle>Personal records</SectionTitle>
            <Card className="!p-0">
              <ul>
                {records.slice(0, 3).map((r, i) => (
                  <li key={r.exercise}>
                    <div className="flex items-center gap-3 px-5 py-3.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[rgba(201,169,97,0.3)] bg-champagne-wash text-champagne">
                        <Icon name="trophy" size={14} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[14.5px]">{r.exercise}</div>
                        <div className="text-[11.5px] text-faint">{formatDay(r.date)}</div>
                      </div>
                      <div className="tnum text-[15px] font-light">
                        {formatKg(r.kg)}
                        <span className="text-[11px] text-muted"> kg × {r.reps}</span>
                      </div>
                    </div>
                    {i < Math.min(3, records.length) - 1 && <div className="ml-[60px] h-px bg-hairline" />}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={onOpenRecords}
                className="flex w-full items-center justify-center gap-1 border-t border-hairline py-3.5 text-[13.5px] font-medium text-champagne active:bg-raised"
              >
                All {records.length} records
                <Icon name="chevron-right" size={14} strokeWidth={2} />
              </button>
            </Card>
          </>
        )}

        {/* ---------- History ---------- */}
        <SectionTitle>Recent workouts</SectionTitle>
        {recent.length === 0 ? (
          <Card>
            <Empty
              icon="dumbbell"
              title="No workouts yet"
              body="Log your first session. Next time, the app fills in last week's weights so you only adjust what changed."
              action={<Button onClick={() => onLog()}>Log a workout</Button>}
            />
          </Card>
        ) : (
          <Card className="!p-0">
            <ul>
              {recent.map((w, i) => {
                const sets = setsByWorkout.get(w.id) ?? [];
                const exerciseCount = new Set(sets.map((s) => s.exercise.toLowerCase())).size;
                return (
                  <li key={w.id}>
                    <button
                      type="button"
                      onClick={() => onLog({ workoutId: w.id })}
                      className="flex w-full items-center gap-3 px-5 py-3.5 text-left active:bg-raised"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px]">{w.name}</div>
                        <div className="truncate text-[11.5px] text-faint">
                          {formatRelativeDay(w.date)} · {exerciseCount}{' '}
                          {exerciseCount === 1 ? 'exercise' : 'exercises'} · {sets.length}{' '}
                          {sets.length === 1 ? 'set' : 'sets'}
                          {w.durationMin ? ` · ${w.durationMin} min` : ''}
                        </div>
                      </div>
                      <div className="tnum shrink-0 text-right text-[12px] text-faint">
                        {Math.round(totalVolumeKg(sets)).toLocaleString('en-GB')} kg
                      </div>
                      <Icon name="chevron-right" size={15} className="shrink-0 text-faint" />
                    </button>
                    {i < recent.length - 1 && <div className="ml-5 h-px bg-hairline" />}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        {recent.length > 0 && (
          <p className="px-2 pb-1 text-center text-[11.5px] text-faint">
            Tap a workout to edit or delete it.
          </p>
        )}
      </div>
    </>
  );
}

function WeeklyGoalPicker({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex shrink-0 items-center gap-1.5 rounded-full border border-hairline px-3 py-1.5">
      <span className="text-[11.5px] text-muted">Goal</span>
      <select
        value={value}
        aria-label="Weekly workout goal"
        onChange={(e) => onChange(Number(e.target.value))}
        className="tnum bg-transparent text-[13px] text-ink outline-none"
      >
        {[1, 2, 3, 4, 5, 6, 7].map((n) => (
          <option key={n} value={n} className="bg-overlay">
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}

function formatKg(kg: number): string {
  return Number.isInteger(kg) ? String(kg) : kg.toFixed(1);
}
