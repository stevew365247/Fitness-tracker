import { useMemo, useState } from 'react';
import { MonthCalendar } from '../components/charts/MonthCalendar';
import { Button } from '../components/ui/Button';
import { Card, SectionTitle } from '../components/ui/Card';
import { Empty } from '../components/ui/Empty';
import { Icon, type IconName } from '../components/ui/Icon';
import { Ring } from '../components/ui/Ring';
import { useToast } from '../components/ui/Toast';
import { HabitSheet } from '../sheets/HabitSheet';
import { useStore } from '../state/store';
import {
  addDays, dowInitial, formatRelativeDay, startOfMonth, todayKey, weekKeys, type DayKey,
} from '../lib/date';
import {
  bestHabitStreak, completionByDay, dayCompletion, habitStep, habitStreak,
  isHabitDone, logIndex, logKey,
} from '../lib/stats';
import type { Habit } from '../db/schema';

/** Offered on first run so the list is never an empty page with a plus button. */
const STARTERS: { name: string; icon: IconName; type: 'check' | 'count'; target: number | null; unit: string | null }[] = [
  { name: 'Gym', icon: 'dumbbell', type: 'check', target: null, unit: null },
  { name: 'Running', icon: 'run', type: 'check', target: null, unit: null },
  { name: 'Steps', icon: 'footprints', type: 'count', target: 8000, unit: 'steps' },
  { name: 'Water', icon: 'droplet', type: 'count', target: 8, unit: 'glasses' },
  { name: 'Reading', icon: 'book', type: 'check', target: null, unit: null },
  { name: 'Sleep 7h+', icon: 'moon', type: 'check', target: null, unit: null },
  { name: 'Ate well', icon: 'apple', type: 'check', target: null, unit: null },
];

export function Habits() {
  const { data, addHabit, setHabitValue } = useStore();
  const { toast } = useToast();

  const today = todayKey();
  const [selected, setSelected] = useState<DayKey>(today);
  const [month, setMonth] = useState<DayKey>(startOfMonth(today));
  const [editMode, setEditMode] = useState(false);
  const [sheet, setSheet] = useState<{ open: boolean; habitId?: string }>({ open: false });

  const habits = useMemo(
    () => data.habits.filter((h) => !h.archived).sort((a, b) => a.order - b.order),
    [data.habits],
  );
  const index = useMemo(() => logIndex(data.habitLogs), [data.habitLogs]);
  const week = weekKeys(today);
  const completion = dayCompletion(habits, index, selected);
  const doneCount = habits.filter((h) => isHabitDone(h, index.get(logKey(h.id, selected)))).length;

  const monthCompletion = useMemo(() => {
    const days: DayKey[] = [];
    for (let d = startOfMonth(month), i = 0; i < 31; i++, d = addDays(d, 1)) {
      if (d.slice(0, 7) !== month.slice(0, 7)) break;
      days.push(d);
    }
    return completionByDay(habits, data.habitLogs, days);
  }, [habits, data.habitLogs, month]);

  const weekCompletion = useMemo(
    () => completionByDay(habits, data.habitLogs, week),
    [habits, data.habitLogs, week],
  );

  const earliest = useMemo(() => {
    const dates = data.habitLogs.map((l) => l.date).sort();
    return dates[0] ?? today;
  }, [data.habitLogs, today]);

  async function addStarters() {
    for (const s of STARTERS) {
      await addHabit({ ...s, step: null });
    }
    toast('Habits added');
  }

  if (habits.length === 0) {
    return (
      <>
        <Header onAdd={() => setSheet({ open: true })} />
        <div className="space-y-3 px-4">
          <Card>
            <Empty
              icon="check-circle"
              title="Choose your habits"
              body="Pick the ones you want to hold. You can add, rename or remove any of them later."
            />
            <div className="space-y-2">
              {STARTERS.map((s) => (
                <div key={s.name} className="flex items-center gap-3 rounded-xl bg-raised px-4 py-2.5">
                  <Icon name={s.icon} size={17} className="shrink-0 text-champagne-dim" />
                  <span className="flex-1 text-[14px]">{s.name}</span>
                  {s.target && (
                    <span className="text-[11.5px] text-faint">
                      {s.target.toLocaleString('en-GB')} {s.unit}
                    </span>
                  )}
                </div>
              ))}
            </div>
            <div className="mt-5 space-y-2">
              <Button full onClick={addStarters}>Add these seven</Button>
              <Button variant="ghost" full onClick={() => setSheet({ open: true })}>
                Create my own instead
              </Button>
            </div>
          </Card>
        </div>
        <HabitSheet open={sheet.open} habitId={sheet.habitId} onClose={() => setSheet({ open: false })} />
      </>
    );
  }

  return (
    <>
      <Header onAdd={() => setSheet({ open: true })} />

      <div className="space-y-3 px-4">
        {/* ---------- Day selector ---------- */}
        <div className="flex gap-1.5">
          {week.map((d) => {
            const isSelected = d === selected;
            const isFuture = d > today;
            const pct = weekCompletion.get(d) ?? 0;
            return (
              <button
                key={d}
                type="button"
                disabled={isFuture}
                onClick={() => setSelected(d)}
                aria-pressed={isSelected}
                aria-label={`${formatRelativeDay(d)}, ${Math.round(pct * 100)} per cent complete`}
                className={`flex flex-1 flex-col items-center gap-1.5 rounded-2xl border py-2.5 transition-colors duration-200 ${
                  isSelected ? 'border-[rgba(201,169,97,0.45)] bg-champagne-wash' : 'border-hairline bg-surface'
                } ${isFuture ? 'opacity-35' : ''}`}
              >
                <span className={`text-[10px] ${isSelected ? 'text-ink' : 'text-faint'}`}>
                  {dowInitial(d)}
                </span>
                <span
                  className="h-[18px] w-[18px] rounded-full"
                  style={{
                    background: isFuture
                      ? 'rgba(255,255,255,0.05)'
                      : pct >= 1
                        ? 'var(--color-champagne)'
                        : pct > 0
                          ? `rgba(201, 169, 97, ${0.2 + pct * 0.6})`
                          : 'rgba(255,255,255,0.07)',
                  }}
                />
              </button>
            );
          })}
        </div>

        {/* ---------- Day summary ---------- */}
        <Card>
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="eyebrow mb-1.5">{formatRelativeDay(selected)}</div>
              <div className="flex items-baseline gap-1.5">
                <span className="tnum text-[30px] font-light leading-none tracking-[-0.03em]">
                  {doneCount}
                </span>
                <span className="text-[13px] text-muted">of {habits.length} complete</span>
              </div>
            </div>
            <Ring
              progress={completion}
              size={58}
              stroke={5}
              label={`${Math.round(completion * 100)} per cent complete`}
            >
              <span className="tnum text-[13px] font-light">{Math.round(completion * 100)}</span>
            </Ring>
          </div>
        </Card>

        {/* ---------- The list ---------- */}
        <SectionTitle
          action={
            <button
              type="button"
              onClick={() => setEditMode((e) => !e)}
              className="text-[12.5px] font-medium text-champagne active:opacity-60"
            >
              {editMode ? 'Done' : 'Edit'}
            </button>
          }
        >
          {editMode ? 'Tap a habit to change it' : 'Tap to complete'}
        </SectionTitle>

        <div className="space-y-2">
          {habits.map((h) => (
            <HabitRow
              key={h.id}
              habit={h}
              date={selected}
              value={index.get(logKey(h.id, selected))?.value ?? 0}
              streak={habitStreak(h, index)}
              editMode={editMode}
              onEdit={() => setSheet({ open: true, habitId: h.id })}
              onSet={(v) => void setHabitValue(h.id, selected, v)}
            />
          ))}
        </div>

        {/* ---------- Month ---------- */}
        <SectionTitle>Month</SectionTitle>
        <Card>
          <MonthCalendar
            month={month}
            onMonthChange={setMonth}
            completion={monthCompletion}
            today={today}
            earliest={earliest}
            selected={selected.slice(0, 7) === month.slice(0, 7) ? selected : undefined}
            onSelectDay={(d) => {
              setSelected(d);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
          <p className="mt-4 border-t border-hairline pt-3 text-center text-[11.5px] text-faint">
            Deeper gold means more of the day&rsquo;s habits complete. Tap a day to fill it in.
          </p>
        </Card>

        {/* ---------- Streaks ---------- */}
        <SectionTitle>Streaks</SectionTitle>
        <Card className="!p-0">
          <ul>
            {habits.map((h, i) => {
              const current = habitStreak(h, index);
              const best = bestHabitStreak(h, data.habitLogs);
              return (
                <li key={h.id}>
                  <div className="flex items-center gap-3 px-5 py-3.5">
                    <Icon name={h.icon as IconName} size={17} className="shrink-0 text-champagne-dim" />
                    <span className="min-w-0 flex-1 truncate text-[14.5px]">{h.name}</span>
                    <div className="text-right">
                      <div className="tnum text-[15px] font-light">
                        {current}
                        <span className="text-[11px] text-muted"> day{current === 1 ? '' : 's'}</span>
                      </div>
                      <div className="text-[11px] text-faint">best {best}</div>
                    </div>
                  </div>
                  {i < habits.length - 1 && <div className="ml-5 h-px bg-hairline" />}
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <HabitSheet open={sheet.open} habitId={sheet.habitId} onClose={() => setSheet({ open: false })} />
    </>
  );
}

function Header({ onAdd }: { onAdd: () => void }) {
  return (
    <header className="flex items-center justify-between gap-4 px-5 pb-5 pt-2">
      <h1 className="text-[27px] font-light tracking-[-0.025em]">Habits</h1>
      <button
        type="button"
        onClick={onAdd}
        aria-label="New habit"
        className="grid h-11 w-11 place-items-center rounded-full bg-champagne text-[#0A0A0B] transition-transform duration-150 active:scale-95"
      >
        <Icon name="plus" size={21} strokeWidth={2} />
      </button>
    </header>
  );
}

function HabitRow({
  habit, value, streak, editMode, onEdit, onSet,
}: {
  habit: Habit;
  date: DayKey;
  value: number;
  streak: number;
  editMode: boolean;
  onEdit: () => void;
  onSet: (v: number) => void;
}) {
  const done = isHabitDone(habit, value > 0 ? { id: '', habitId: habit.id, date: '', value } : undefined);
  const step = habitStep(habit);
  const target = habit.target ?? 1;

  const body = (
    <>
      {habit.type === 'count' && !done ? (
        // The ring shows how far through the goal you are at a glance.
        <span className="relative grid h-9 w-9 shrink-0 place-items-center">
          <Ring
            progress={target > 0 ? value / target : 0}
            size={36}
            stroke={2.5}
            trackColor="rgba(255,255,255,0.08)"
          >
            <Icon name={habit.icon as IconName} size={15} className="text-champagne-dim" />
          </Ring>
        </span>
      ) : (
        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border transition-colors duration-200 ${
            done
              ? 'border-transparent bg-champagne text-[#0A0A0B]'
              : 'border-hairline bg-raised text-champagne-dim'
          }`}
        >
          <Icon name={habit.icon as IconName} size={17} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className={`truncate text-[15px] ${done ? 'text-ink' : 'text-ink'}`}>{habit.name}</div>
        <div className="truncate text-[11.5px] text-faint">
          {habit.type === 'count'
            ? `${value.toLocaleString('en-GB')} of ${target.toLocaleString('en-GB')}${habit.unit ? ` ${habit.unit}` : ''}`
            : done
              ? `${streak} day${streak === 1 ? '' : 's'} running`
              : streak > 0
                ? `${streak} day streak — not yet today`
                : 'Not yet today'}
        </div>
      </div>
    </>
  );

  if (editMode) {
    return (
      <button
        type="button"
        onClick={onEdit}
        className="card flex w-full items-center gap-3 p-3.5 text-left active:bg-raised"
      >
        {body}
        <Icon name="edit" size={16} className="shrink-0 text-faint" />
      </button>
    );
  }

  if (habit.type === 'count') {
    return (
      <div className="card flex items-center gap-3 p-3.5">
        {body}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            aria-label={`Remove ${step} from ${habit.name}`}
            onClick={() => onSet(Math.max(0, value - step))}
            disabled={value <= 0}
            className="grid h-10 w-10 place-items-center rounded-xl border border-hairline bg-raised text-muted disabled:opacity-30 active:bg-overlay active:text-ink"
          >
            <Icon name="minus" size={15} strokeWidth={2} />
          </button>
          <button
            type="button"
            aria-label={`Add ${step} to ${habit.name}`}
            onClick={() => onSet(value + step)}
            className={`grid h-10 w-10 place-items-center rounded-xl border transition-colors duration-150 ${
              done
                ? 'border-transparent bg-champagne text-[#0A0A0B]'
                : 'border-hairline bg-raised text-champagne active:bg-overlay'
            }`}
          >
            <Icon name="plus" size={15} strokeWidth={2} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={done}
      aria-label={habit.name}
      onClick={() => onSet(done ? 0 : 1)}
      className="card flex w-full items-center gap-3 p-3.5 text-left transition-transform duration-150 active:scale-[0.985] active:bg-raised"
    >
      {body}
      <span
        className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border transition-colors duration-200 ${
          done ? 'border-transparent bg-champagne text-[#0A0A0B]' : 'border-hairline-strong text-transparent'
        }`}
      >
        <Icon name="check" size={18} strokeWidth={2.4} />
      </span>
    </button>
  );
}
