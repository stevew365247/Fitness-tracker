import { useEffect, useMemo, useState } from 'react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Icon } from '../components/ui/Icon';
import { OverlayScreen } from '../components/ui/OverlayScreen';
import { Stepper } from '../components/ui/Stepper';
import { useToast } from '../components/ui/Toast';
import { ExercisePickerSheet } from '../sheets/ExercisePickerSheet';
import { useStore, uid, type NewWorkout } from '../state/store';
import { formatRelativeDay, todayKey } from '../lib/date';
import { lastPerformance, newRecordsIn, personalRecords, totalVolumeKg } from '../lib/stats';

interface DraftSet {
  id: string;
  reps: number;
  kg: number;
}

interface DraftExercise {
  id: string;
  name: string;
  sets: DraftSet[];
}

interface Props {
  /** Editing an existing workout. */
  workoutId?: string;
  /** Starting a new workout from a saved template. */
  templateId?: string;
  onClose: () => void;
}

const WEIGHT_STEP = 2.5;

export function WorkoutLogger({ workoutId, templateId, onClose }: Props) {
  const { data, addWorkout, updateWorkout, deleteWorkout, restoreWorkout, saveTemplate } = useStore();
  const { toast } = useToast();

  const editing = workoutId ? data.workouts.find((w) => w.id === workoutId) : undefined;

  const [date, setDate] = useState(() => editing?.date ?? todayKey());
  const [name, setName] = useState(() => editing?.name ?? '');
  const [exercises, setExercises] = useState<DraftExercise[]>([]);
  const [duration, setDuration] = useState<number>(() => editing?.durationMin ?? 0);
  const [durationTouched, setDurationTouched] = useState(!!editing);
  const [picker, setPicker] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [startedAt] = useState(() => Date.now());

  // Build the opening draft once.
  useEffect(() => {
    if (editing) {
      const mine = data.sets
        .filter((s) => s.workoutId === editing.id)
        .sort((a, b) => a.order - b.order);
      const grouped: DraftExercise[] = [];
      for (const s of mine) {
        const key = s.exercise.trim().toLowerCase();
        let group = grouped.find((g) => g.name.trim().toLowerCase() === key);
        if (!group) {
          group = { id: uid('de'), name: s.exercise, sets: [] };
          grouped.push(group);
        }
        group.sets.push({ id: uid('ds'), reps: s.reps, kg: s.kg });
      }
      setExercises(grouped);
      return;
    }

    const template = templateId ? data.templates.find((t) => t.id === templateId) : undefined;
    if (template) {
      setName(template.name);
      setExercises(
        template.exercises.map((te) => {
          const last = lastPerformance(te.name, data.sets, data.workouts);
          const count = Math.max(1, te.sets);
          return {
            id: uid('de'),
            name: te.name,
            sets: Array.from({ length: count }, (_, i) => ({
              id: uid('ds'),
              // Prefer what you actually lifted last time over the template's plan.
              reps: last?.sets[i]?.reps ?? last?.sets[last.sets.length - 1]?.reps ?? te.reps,
              kg: last?.sets[i]?.kg ?? last?.sets[last.sets.length - 1]?.kg ?? te.kg ?? 0,
            })),
          };
        }),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A live timer fills in the duration for a session logged as it happens.
  useEffect(() => {
    if (durationTouched) return;
    const tick = () => setDuration(Math.round((Date.now() - startedAt) / 60000));
    const id = window.setInterval(tick, 15_000);
    return () => window.clearInterval(id);
  }, [durationTouched, startedAt]);

  const flatSets = useMemo(
    () =>
      exercises.flatMap((e) =>
        e.sets.map((s) => ({ exercise: e.name, reps: s.reps, kg: s.kg })),
      ),
    [exercises],
  );

  const records = useMemo(() => personalRecords(data.sets, data.workouts), [data.sets, data.workouts]);
  const volume = useMemo(
    () => totalVolumeKg(flatSets.map((s, i) => ({ ...s, id: String(i), workoutId: '', order: i }))),
    [flatSets],
  );

  function addExercise(exerciseName: string) {
    const last = lastPerformance(exerciseName, data.sets, data.workouts, workoutId);
    setExercises((prev) => [
      ...prev,
      {
        id: uid('de'),
        name: exerciseName,
        sets:
          last && last.sets.length > 0
            ? last.sets.map((s) => ({ id: uid('ds'), reps: s.reps, kg: s.kg }))
            : [{ id: uid('ds'), reps: 8, kg: 20 }],
      },
    ]);
    if (!name.trim()) setName(suggestName(exerciseName));
  }

  function updateSet(exId: string, setId: string, patch: Partial<DraftSet>) {
    setExercises((prev) =>
      prev.map((e) =>
        e.id === exId
          ? { ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }
          : e,
      ),
    );
  }

  function addSet(exId: string) {
    setExercises((prev) =>
      prev.map((e) => {
        if (e.id !== exId) return e;
        const last = e.sets[e.sets.length - 1];
        return {
          ...e,
          sets: [...e.sets, { id: uid('ds'), reps: last?.reps ?? 8, kg: last?.kg ?? 20 }],
        };
      }),
    );
  }

  function removeSet(exId: string, setId: string) {
    setExercises((prev) =>
      prev
        .map((e) => (e.id === exId ? { ...e, sets: e.sets.filter((s) => s.id !== setId) } : e))
        .filter((e) => e.sets.length > 0),
    );
  }

  function removeExercise(exId: string) {
    setExercises((prev) => prev.filter((e) => e.id !== exId));
  }

  async function save() {
    const usable = flatSets.filter((s) => s.reps > 0);
    if (usable.length === 0) {
      toast('Add at least one set first', { icon: 'info' });
      return;
    }

    const draft: NewWorkout = {
      date,
      name: name.trim() || 'Workout',
      durationMin: duration > 0 ? duration : null,
      sets: usable,
    };

    const beaten = newRecordsIn(usable, records);

    if (editing) {
      await updateWorkout(editing.id, draft);
      toast('Workout updated');
    } else {
      await addWorkout(draft);
      if (beaten.length === 1) toast(`New record — ${beaten[0]}`, { icon: 'trophy' });
      else if (beaten.length > 1) toast(`${beaten.length} new personal records`, { icon: 'trophy' });
      else toast('Workout logged');
    }
    onClose();
  }

  async function remove() {
    if (!editing) return;
    const removed = await deleteWorkout(editing.id);
    onClose();
    if (removed) {
      toast('Workout deleted', { icon: 'trash', undo: () => void restoreWorkout(removed) });
    }
  }

  async function storeAsTemplate() {
    if (exercises.length === 0) return;
    await saveTemplate({
      name: name.trim() || 'Workout',
      exercises: exercises.map((e) => ({
        name: e.name,
        sets: e.sets.length,
        reps: e.sets[0]?.reps ?? 8,
        kg: e.sets[0]?.kg ?? null,
      })),
    });
    toast('Saved as a template');
  }

  return (
    <OverlayScreen
      title={editing ? 'Edit workout' : 'Log workout'}
      onBack={onClose}
      action={
        editing ? (
          <button
            type="button"
            onClick={() => setConfirmDelete((c) => !c)}
            aria-label="Delete workout"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted active:bg-surface active:text-[#E0685F]"
          >
            <Icon name="trash" size={18} />
          </button>
        ) : undefined
      }
    >
      <div className="space-y-3 px-4 pb-28">
        {/* ---------- Session details ---------- */}
        <Card className="!p-4">
          <input
            type="text"
            value={name}
            placeholder="Session name — Push, Legs, Full body…"
            aria-label="Workout name"
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            className="mb-3 w-full bg-transparent text-[19px] font-light tracking-[-0.015em] outline-none placeholder:text-faint"
          />
          <div className="flex items-center gap-2">
            <label className="flex flex-1 items-center gap-2 rounded-xl border border-hairline bg-raised px-3 py-2.5">
              <Icon name="calendar" size={15} className="shrink-0 text-faint" />
              <input
                type="date"
                value={date}
                max={todayKey()}
                aria-label="Workout date"
                onChange={(e) => e.target.value && setDate(e.target.value)}
                className="w-full bg-transparent text-[13.5px] outline-none"
              />
            </label>
            <label className="flex items-center gap-1.5 rounded-xl border border-hairline bg-raised px-3 py-2.5">
              <Icon name="clock" size={15} className="shrink-0 text-faint" />
              <input
                type="number"
                inputMode="numeric"
                value={duration || ''}
                placeholder="0"
                aria-label="Duration in minutes"
                onChange={(e) => {
                  setDurationTouched(true);
                  setDuration(Math.max(0, Math.min(600, Number(e.target.value) || 0)));
                }}
                className="tnum w-11 bg-transparent text-center text-[13.5px] outline-none"
              />
              <span className="text-[12px] text-faint">min</span>
            </label>
          </div>
          {!editing && !durationTouched && (
            <p className="mt-2.5 text-[11.5px] text-faint">
              Timing this session — the duration fills itself in. Tap it to set your own.
            </p>
          )}
        </Card>

        {/* ---------- Exercises ---------- */}
        {exercises.map((ex) => {
          const last = lastPerformance(ex.name, data.sets, data.workouts, workoutId);
          return (
            <Card key={ex.id} className="!p-0">
              <div className="flex items-start justify-between gap-3 px-4 pb-3 pt-4">
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-[16px] font-medium tracking-[-0.01em]">{ex.name}</h3>
                  {last ? (
                    <p className="mt-1 truncate text-[11.5px] text-faint">
                      {formatRelativeDay(last.date)} ·{' '}
                      {last.sets.map((s) => `${formatKg(s.kg)}×${s.reps}`).join(', ')}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11.5px] text-faint">First time logging this</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeExercise(ex.id)}
                  aria-label={`Remove ${ex.name}`}
                  className="-mr-1 -mt-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-faint active:bg-raised active:text-ink"
                >
                  <Icon name="close" size={16} />
                </button>
              </div>

              <ul className="px-4">
                {ex.sets.map((s, i) => (
                  <li key={s.id} className="flex items-center gap-2 py-1.5">
                    <span className="tnum w-4 shrink-0 text-[12px] text-faint">{i + 1}</span>
                    <Stepper
                      label={`Weight for set ${i + 1} of ${ex.name}`}
                      value={s.kg}
                      step={WEIGHT_STEP}
                      max={600}
                      decimals={1}
                      suffix="kg"
                      width={54}
                      onChange={(v) => updateSet(ex.id, s.id, { kg: v })}
                    />
                    <span className="shrink-0 text-[12px] text-faint">×</span>
                    <Stepper
                      label={`Reps for set ${i + 1} of ${ex.name}`}
                      value={s.reps}
                      step={1}
                      max={100}
                      width={34}
                      onChange={(v) => updateSet(ex.id, s.id, { reps: v })}
                    />
                    <button
                      type="button"
                      onClick={() => removeSet(ex.id, s.id)}
                      aria-label={`Remove set ${i + 1} of ${ex.name}`}
                      className="ml-auto grid h-10 w-8 shrink-0 place-items-center rounded-lg text-faint active:text-[#E0685F]"
                    >
                      {/* A trash icon, not a minus: a second minus beside the
                          steppers would read as "decrease", not "delete". */}
                      <Icon name="trash" size={14} />
                    </button>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => addSet(ex.id)}
                className="mt-1 flex w-full items-center justify-center gap-1.5 border-t border-hairline py-3 text-[13.5px] font-medium text-champagne active:bg-raised"
              >
                <Icon name="plus" size={15} strokeWidth={2} />
                Add set
              </button>
            </Card>
          );
        })}

        <Button variant="secondary" full onClick={() => setPicker(true)}>
          <Icon name="plus" size={17} strokeWidth={2} />
          {exercises.length === 0 ? 'Add your first exercise' : 'Add exercise'}
        </Button>

        {exercises.length > 0 && (
          <>
            <div className="flex items-center justify-between px-2 pt-1 text-[12px] text-faint">
              <span>
                {exercises.length} {exercises.length === 1 ? 'exercise' : 'exercises'} ·{' '}
                {flatSets.length} {flatSets.length === 1 ? 'set' : 'sets'}
              </span>
              <span className="tnum">{Math.round(volume).toLocaleString('en-GB')} kg volume</span>
            </div>

            {!editing && (
              <Button variant="ghost" full onClick={storeAsTemplate}>
                Save this as a template
              </Button>
            )}
          </>
        )}

        {confirmDelete && editing && (
          <Card className="!border-[rgba(224,104,95,0.25)] !bg-[rgba(224,104,95,0.05)]">
            <p className="mb-3.5 text-[13.5px] leading-snug">
              Delete this workout and all its sets? You can undo straight afterwards.
            </p>
            <div className="flex gap-2">
              <Button variant="danger" className="min-h-[46px] flex-1" onClick={remove}>
                Delete
              </Button>
              <Button
                variant="secondary"
                className="min-h-[46px] flex-1"
                onClick={() => setConfirmDelete(false)}
              >
                Keep
              </Button>
            </div>
          </Card>
        )}
      </div>

      {/* ---------- Sticky save ---------- */}
      <div
        className="fixed inset-x-0 bottom-0 z-10 border-t border-hairline bg-[rgba(10,10,11,0.92)] px-4 pt-3 backdrop-blur-xl"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)' }}
      >
        <div className="mx-auto max-w-[520px]">
          <Button full onClick={save} disabled={flatSets.length === 0}>
            {editing ? 'Save changes' : 'Finish workout'}
          </Button>
        </div>
      </div>

      <ExercisePickerSheet open={picker} onClose={() => setPicker(false)} onPick={addExercise} />
    </OverlayScreen>
  );
}

function formatKg(kg: number): string {
  return Number.isInteger(kg) ? String(kg) : kg.toFixed(1);
}

/** A first guess at the session name from its opening exercise. */
function suggestName(exercise: string): string {
  const e = exercise.toLowerCase();
  if (/(squat|leg|lunge|calf|hamstring|deadlift)/.test(e)) return 'Legs';
  if (/(bench|chest|press|fly|dip|tricep)/.test(e)) return 'Push';
  if (/(row|pull|lat|curl|bicep|face)/.test(e)) return 'Pull';
  if (/(run|bike|row machine|cardio)/.test(e)) return 'Cardio';
  return 'Workout';
}
