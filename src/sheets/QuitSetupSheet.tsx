import { useEffect, useState } from 'react';
import { Sheet } from '../components/ui/Sheet';
import { Button } from '../components/ui/Button';
import { ErrorNote, Field, FieldRow, Label, Note } from '../components/ui/Field';
import { useToast } from '../components/ui/Toast';
import { useStore } from '../state/store';
import { fromLocalInputValue, toLocalInputValue } from '../lib/date';
import type { QuitKind } from '../db/schema';

const COPY = {
  smoking: {
    title: 'Smoke-free',
    when: 'When did you stop smoking?',
    cost: 'Daily spend before quitting',
    costNote: 'Optional — used to work out what you have saved.',
    count: 'Cigarettes a day before quitting',
    countNote: 'Optional — used to count what you have avoided.',
  },
  alcohol: {
    title: 'Alcohol-free',
    when: 'When did you stop drinking?',
    cost: 'Average daily spend before quitting',
    costNote: 'Optional — spread your weekly spend across seven days.',
    count: null,
    countNote: null,
  },
} as const;

interface Props {
  open: boolean;
  onClose: () => void;
  kind: QuitKind;
}

export function QuitSetupSheet({ open, onClose, kind }: Props) {
  const { data, saveQuit } = useStore();
  const { toast } = useToast();
  const copy = COPY[kind];
  const existing = data.quits.find((q) => q.id === kind);
  const isNew = !existing || !existing.enabled;

  const [when, setWhen] = useState('');
  const [cost, setCost] = useState('');
  const [count, setCount] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setWhen(toLocalInputValue(existing?.quitAt ?? new Date().toISOString()));
    setCost(existing?.costPerDay != null ? String(existing.costPerDay) : '');
    setCount(existing?.cigsPerDay != null ? String(existing.cigsPerDay) : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, kind]);

  async function save() {
    if (!when) {
      setError('Choose the date and time you stopped.');
      return;
    }
    const quitAt = fromLocalInputValue(when);
    if (new Date(quitAt).getTime() > Date.now()) {
      setError('That is in the future — choose when you actually stopped.');
      return;
    }
    const costNum = cost.trim() ? Number(cost.replace(',', '.')) : null;
    if (costNum != null && (!Number.isFinite(costNum) || costNum < 0)) {
      setError('Daily spend must be a number, or left empty.');
      return;
    }
    const countNum = count.trim() ? Number(count) : null;
    if (countNum != null && (!Number.isFinite(countNum) || countNum < 0)) {
      setError('That must be a number, or left empty.');
      return;
    }

    await saveQuit(kind, {
      enabled: true,
      quitAt,
      costPerDay: costNum,
      cigsPerDay: kind === 'smoking' ? countNum : null,
    });
    toast(isNew ? `${copy.title} tracker started` : 'Tracker updated');
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title={isNew ? `Start ${copy.title.toLowerCase()}` : 'Edit tracker'}>
      <FieldRow>
        <Label>{copy.when}</Label>
        <Field
          aria-label="Date and time you stopped"
          type="datetime-local"
          value={when}
          max={toLocalInputValue(new Date().toISOString())}
          onChange={(e) => {
            setWhen(e.target.value);
            setError(null);
          }}
        />
        <Note>The counter runs from this moment. You can change it later.</Note>
      </FieldRow>

      <FieldRow>
        <Label hint="Optional">{copy.cost}</Label>
        <Field
          aria-label="Daily spend"
          type="number"
          inputMode="decimal"
          step="0.01"
          placeholder="0.00"
          suffix="£ / day"
          value={cost}
          onChange={(e) => {
            setCost(e.target.value);
            setError(null);
          }}
        />
        <Note>{copy.costNote}</Note>
      </FieldRow>

      {copy.count && (
        <FieldRow>
          <Label hint="Optional">{copy.count}</Label>
          <Field
            aria-label="Cigarettes a day"
            type="number"
            inputMode="numeric"
            step="1"
            placeholder="0"
            suffix="a day"
            value={count}
            onChange={(e) => {
              setCount(e.target.value);
              setError(null);
            }}
          />
          <Note>{copy.countNote}</Note>
        </FieldRow>
      )}

      {error && <div className="mb-4"><ErrorNote>{error}</ErrorNote></div>}

      <Button full onClick={save} className="mb-2">
        {isNew ? 'Start counter' : 'Save changes'}
      </Button>
    </Sheet>
  );
}
