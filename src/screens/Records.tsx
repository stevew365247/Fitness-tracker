import { useMemo, useState } from 'react';
import { Card } from '../components/ui/Card';
import { Empty } from '../components/ui/Empty';
import { Icon } from '../components/ui/Icon';
import { OverlayScreen } from '../components/ui/OverlayScreen';
import { useStore } from '../state/store';
import { exerciseSessions, personalRecords } from '../lib/stats';
import { formatDay } from '../lib/date';

export function Records({ onBack }: { onBack: () => void }) {
  const { data } = useStore();
  const [expanded, setExpanded] = useState<string | null>(null);

  const records = useMemo(
    () => personalRecords(data.sets, data.workouts),
    [data.sets, data.workouts],
  );

  const byExercise = useMemo(
    () => [...records].sort((a, b) => a.exercise.localeCompare(b.exercise, 'en-GB')),
    [records],
  );

  return (
    <OverlayScreen title="Personal records" onBack={onBack}>
      <div className="px-4">
        {byExercise.length === 0 ? (
          <Card>
            <Empty
              icon="trophy"
              title="No records yet"
              body="Log a workout with weights and reps, and your best set for each exercise appears here."
            />
          </Card>
        ) : (
          <Card className="!p-0">
            <ul>
              {byExercise.map((r, i) => {
                const open = expanded === r.exercise;
                const sessions = open
                  ? exerciseSessions(r.exercise, data.sets, data.workouts).slice(0, 8)
                  : [];
                return (
                  <li key={r.exercise}>
                    <button
                      type="button"
                      onClick={() => setExpanded(open ? null : r.exercise)}
                      aria-expanded={open}
                      className="flex w-full items-center gap-3 px-5 py-4 text-left active:bg-raised"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px]">{r.exercise}</div>
                        <div className="text-[12px] text-faint">{formatDay(r.date)}</div>
                      </div>
                      <div className="text-right">
                        <div className="tnum text-[17px] font-light text-champagne">
                          {formatKg(r.kg)}
                          <span className="ml-0.5 text-[11px] text-muted">kg</span>
                        </div>
                        <div className="tnum text-[11.5px] text-faint">× {r.reps}</div>
                      </div>
                      <span className={`shrink-0 text-faint transition-transform duration-200 ${open ? 'rotate-180' : ''}`}>
                        <Icon name="chevron-down" size={15} />
                      </span>
                    </button>

                    {open && (
                      <div className="border-t border-hairline bg-raised px-5 py-3">
                        <div className="eyebrow mb-2.5">Recent sessions</div>
                        <ul className="space-y-2">
                          {sessions.map((s) => (
                            <li key={s.workoutId} className="flex items-baseline justify-between gap-3">
                              <span className="shrink-0 text-[12.5px] text-muted">
                                {formatDay(s.date)}
                              </span>
                              <span className="tnum truncate text-right text-[12.5px] text-faint">
                                {s.sets.map((x) => `${formatKg(x.kg)}×${x.reps}`).join('  ')}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {i < byExercise.length - 1 && <div className="ml-5 h-px bg-hairline" />}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        {byExercise.length > 0 && (
          <p className="px-2 pt-3 text-center text-[11.5px] leading-relaxed text-faint">
            Your heaviest set for each exercise, ranked by estimated one-rep max.
            Tap an exercise to see its recent sessions.
          </p>
        )}
      </div>
    </OverlayScreen>
  );
}

function formatKg(kg: number): string {
  return Number.isInteger(kg) ? String(kg) : kg.toFixed(1);
}
