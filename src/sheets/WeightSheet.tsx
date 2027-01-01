import { useEffect, useState } from 'react';
import { Sheet } from '../components/ui/Sheet';
import { Button } from '../components/ui/Button';
import { ErrorNote, Field, FieldRow, Label, Note } from '../components/ui/Field';
import { Segmented } from '../components/ui/Segmented';
import { Icon } from '../components/ui/Icon';
import { useToast } from '../components/ui/Toast';
import { useStore } from '../state/store';
import { formatRelativeDay, todayKey, type DayKey } from '../lib/date';
import { toDisplay, toKg, unitLabel } from '../lib/units';
import type { Units } from '../db/schema';

/** Plausible human weights, in kilograms. Guards against a slipped decimal. */
const MIN_KG = 20;
const MAX_KG = 400;

interface Props {
  open: boolean;
  onClose: () => void;
  /** Editing an existing entry. */
  entryId?: string;
}

export function WeightSheet({ open, onClose, entryId }: Props) {
  const { data, saveWeight, updateWeight, deleteWeight, restoreWeight, setSettings } = useStore();
  const { toast } = useToast();
  const units = data.settings.units;

  const entry = entryId ? data.weights.find((w) => w.id === entryId) : undefined;

  const [value, setValue] = useState('');
  const [date, setDate] = useState<DayKey>(todayKey());
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Reset the form each time the sheet opens.
  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);
    if (entry) {
      setValue(toDisplay(entry.kg, units).toFixed(1));
      setDate(entry.date);
      setNote(entry.note ?? '');
    } else {
      const last = [...data.weights].sort((a, b) => (a.date < b.date ? 1 : -1))[0];
      setValue(last ? toDisplay(last.kg, units).toFixed(1) : '');
      setDate(todayKey());
      setNote('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, entryId]);

  const existingOnDate = !entry && data.weights.some((w) => w.date === date);

  async function handleSave() {
    const parsed = Number(value.replace(',', '.'));
    if (!value.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      setError('Enter a weight.');
      return;
    }
    const kg = toKg(parsed, units);
    if (kg < MIN_KG || kg > MAX_KG) {
      setError(
        `That looks wrong — enter a weight between ${toDisplay(MIN_KG, units).toFixed(0)} and ${toDisplay(MAX_KG, units).toFixed(0)} ${unitLabel(units)}.`,
      );
      return;
    }
    if (date > todayKey()) {
      setError('You cannot record a weight in the future.');
      return;
    }

    const rounded = Math.round(kg * 1000) / 1000;
    if (entry) {
      await updateWeight(entry.id, { kg: rounded, date, note: note.trim() || undefined });
      toast('Weight updated');
    } else {
      const result = await saveWeight(date, rounded, note.trim() || undefined);
      toast(result === 'updated' ? 'Weight updated' : 'Weight recorded');
    }
    onClose();
  }

  async function handleDelete() {
    if (!entry) return;
    const removed = await deleteWeight(entry.id);
    onClose();
    if (removed) {
      toast('Entry deleted', { icon: 'trash', undo: () => void restoreWeight(removed) });
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={entry ? 'Edit weight' : 'Record weight'}
      action={
        entry ? (
          <button
            type="button"
            data-no-autofocus
            onClick={() => setConfirmDelete((c) => !c)}
            aria-label="Delete entry"
            className="grid h-9 w-9 place-items-center rounded-full text-muted active:bg-raised active:text-[#E0685F]"
          >
            <Icon name="trash" size={17} />
          </button>
        ) : undefined
      }
    >
      <FieldRow>
        <Label hint={formatRelativeDay(date)}>Weight</Label>
        <Field
          aria-label="Weight"
          display
          type="number"
          inputMode="decimal"
          step="0.1"
          placeholder="0.0"
          suffix={unitLabel(units)}
          value={value}
          invalid={!!error}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
        />
        {error && <ErrorNote>{error}</ErrorNote>}
      </FieldRow>

      <FieldRow>
        <Label>Unit</Label>
        <Segmented<Units>
          options={[
            { value: 'kg', label: 'Kilograms' },
            { value: 'lb', label: 'Pounds' },
          ]}
          value={units}
          onChange={(u) => {
            // Keep the number the user is looking at pointing at the same body weight.
            const parsed = Number(value.replace(',', '.'));
            if (Number.isFinite(parsed) && parsed > 0) {
              setValue(toDisplay(toKg(parsed, units), u).toFixed(1));
            }
            void setSettings({ units: u });
          }}
        />
        <Note>Changes the unit everywhere. Your history is converted, not rewritten.</Note>
      </FieldRow>

      <FieldRow>
        <Label>Date</Label>
        <Field
          aria-label="Date"
          type="date"
          value={date}
          max={todayKey()}
          onChange={(e) => {
            if (e.target.value) setDate(e.target.value);
            setError(null);
          }}
        />
        {existingOnDate && <Note>This date already has an entry — saving will replace it.</Note>}
      </FieldRow>

      <FieldRow>
        <Label hint="Optional">Note</Label>
        <Field
          aria-label="Note"
          type="text"
          placeholder="After breakfast, post-holiday…"
          value={note}
          maxLength={80}
          onChange={(e) => setNote(e.target.value)}
        />
      </FieldRow>

      {confirmDelete && entry && (
        <div className="mb-5 rounded-2xl border border-[rgba(224,104,95,0.25)] bg-[rgba(224,104,95,0.06)] p-4">
          <p className="mb-3 text-[13.5px] leading-snug text-ink">
            Delete this entry? You can undo straight afterwards.
          </p>
          <div className="flex gap-2">
            <Button variant="danger" onClick={handleDelete} className="flex-1 min-h-[44px]">
              Delete
            </Button>
            <Button variant="secondary" onClick={() => setConfirmDelete(false)} className="flex-1 min-h-[44px]">
              Keep
            </Button>
          </div>
        </div>
      )}

      <Button full onClick={handleSave} className="mb-2">
        {entry ? 'Save changes' : 'Record weight'}
      </Button>
    </Sheet>
  );

}
