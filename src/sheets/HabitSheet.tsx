import { useEffect, useState } from 'react';
import { Sheet } from '../components/ui/Sheet';
import { Button } from '../components/ui/Button';
import { ErrorNote, Field, FieldRow, Label, Note } from '../components/ui/Field';
import { Icon, type IconName } from '../components/ui/Icon';
import { Segmented } from '../components/ui/Segmented';
import { useToast } from '../components/ui/Toast';
import { useStore } from '../state/store';
import type { HabitType } from '../db/schema';

export const HABIT_ICONS: IconName[] = [
  'check-circle', 'dumbbell', 'run', 'footprints', 'droplet', 'book',
  'moon', 'apple', 'heart', 'sun', 'flame', 'target', 'clock', 'scale',
];

interface Props {
  open: boolean;
  onClose: () => void;
  habitId?: string;
}

export function HabitSheet({ open, onClose, habitId }: Props) {
  const { data, addHabit, updateHabit, deleteHabit } = useStore();
  const { toast } = useToast();
  const habit = habitId ? data.habits.find((h) => h.id === habitId) : undefined;

  const [name, setName] = useState('');
  const [icon, setIcon] = useState<IconName>('check-circle');
  const [type, setType] = useState<HabitType>('check');
  const [target, setTarget] = useState('');
  const [unit, setUnit] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    setName(habit?.name ?? '');
    setIcon((habit?.icon as IconName) ?? 'check-circle');
    setType(habit?.type ?? 'check');
    setTarget(habit?.target != null ? String(habit.target) : '');
    setUnit(habit?.unit ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, habitId]);

  async function save() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Give the habit a name.');
      return;
    }
    let targetNum: number | null = null;
    if (type === 'count') {
      targetNum = Number(target);
      if (!Number.isFinite(targetNum) || targetNum <= 0) {
        setError('Set a daily goal greater than zero.');
        return;
      }
    }

    if (habit) {
      await updateHabit(habit.id, {
        name: trimmed, icon, type,
        target: targetNum,
        unit: type === 'count' ? unit.trim() || null : null,
      });
      toast('Habit updated');
    } else {
      await addHabit({
        name: trimmed, icon, type,
        target: targetNum,
        unit: type === 'count' ? unit.trim() || null : null,
        step: null,
      });
      toast('Habit added');
    }
    onClose();
  }

  async function remove() {
    if (!habit) return;
    await deleteHabit(habit.id);
    toast('Habit deleted', { icon: 'trash' });
    onClose();
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={habit ? 'Edit habit' : 'New habit'}
      action={
        habit ? (
          <button
            type="button"
            data-no-autofocus
            onClick={() => setConfirmDelete((c) => !c)}
            aria-label="Delete habit"
            className="grid h-9 w-9 place-items-center rounded-full text-muted active:bg-raised active:text-[#E0685F]"
          >
            <Icon name="trash" size={17} />
          </button>
        ) : undefined
      }
    >
      <FieldRow>
        <Label>Name</Label>
        <Field
          aria-label="Habit name"
          type="text"
          placeholder="Morning walk, Meditate, Stretch…"
          value={name}
          maxLength={32}
          invalid={!!error && !name.trim()}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />
      </FieldRow>

      <FieldRow>
        <Label>Icon</Label>
        <div className="grid grid-cols-7 gap-2">
          {HABIT_ICONS.map((i) => (
            <button
              key={i}
              type="button"
              aria-label={`Icon ${i}`}
              aria-pressed={icon === i}
              onClick={() => setIcon(i)}
              className={`grid aspect-square place-items-center rounded-xl border transition-colors duration-150 ${
                icon === i
                  ? 'border-[rgba(201,169,97,0.5)] bg-champagne-wash text-champagne'
                  : 'border-hairline bg-raised text-muted active:text-ink'
              }`}
            >
              <Icon name={i} size={18} />
            </button>
          ))}
        </div>
      </FieldRow>

      <FieldRow>
        <Label>Type</Label>
        <Segmented<HabitType>
          options={[
            { value: 'check', label: 'Done or not' },
            { value: 'count', label: 'Count towards a goal' },
          ]}
          value={type}
          onChange={(t) => {
            setType(t);
            setError(null);
          }}
        />
        <Note>
          {type === 'check'
            ? 'One tap marks the day complete.'
            : 'Tally up through the day until you reach the goal.'}
        </Note>
      </FieldRow>

      {type === 'count' && (
        <FieldRow>
          <Label>Daily goal</Label>
          <div className="flex gap-2">
            <Field
              aria-label="Daily goal"
              type="number"
              inputMode="numeric"
              placeholder="8"
              className="flex-1"
              value={target}
              invalid={!!error && type === 'count'}
              onChange={(e) => {
                setTarget(e.target.value);
                setError(null);
              }}
            />
            <Field
              aria-label="Goal unit"
              type="text"
              placeholder="glasses"
              className="flex-1"
              value={unit}
              maxLength={16}
              onChange={(e) => setUnit(e.target.value)}
            />
          </div>
          <Note>For example 8 glasses, 8,000 steps, or 30 minutes.</Note>
        </FieldRow>
      )}

      {error && <div className="mb-4"><ErrorNote>{error}</ErrorNote></div>}

      {confirmDelete && habit && (
        <div className="mb-5 rounded-2xl border border-[rgba(224,104,95,0.25)] bg-[rgba(224,104,95,0.06)] p-4">
          <p className="mb-3 text-[13.5px] leading-snug">
            Delete this habit and its whole history? This cannot be undone.
          </p>
          <div className="flex gap-2">
            <Button variant="danger" onClick={remove} className="min-h-[44px] flex-1">
              Delete
            </Button>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)} className="min-h-[44px] flex-1">
              Keep
            </Button>
          </div>
        </div>
      )}

      <Button full onClick={save} className="mb-2">
        {habit ? 'Save changes' : 'Add habit'}
      </Button>
    </Sheet>
  );
}
