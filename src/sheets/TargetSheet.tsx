import { useEffect, useState } from 'react';
import { Sheet } from '../components/ui/Sheet';
import { Button } from '../components/ui/Button';
import { ErrorNote, Field, FieldRow, Label, Note } from '../components/ui/Field';
import { useToast } from '../components/ui/Toast';
import { useStore } from '../state/store';
import { toDisplay, toKg, unitLabel } from '../lib/units';
import { weightStats } from '../lib/stats';

export function TargetSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data, setSettings } = useStore();
  const { toast } = useToast();
  const units = data.settings.units;
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setValue(
      data.settings.targetWeightKg != null
        ? toDisplay(data.settings.targetWeightKg, units).toFixed(1)
        : '',
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const stats = weightStats(data.weights, data.settings);

  async function save() {
    const parsed = Number(value.replace(',', '.'));
    if (!value.trim()) {
      await setSettings({ targetWeightKg: null });
      toast('Target cleared');
      onClose();
      return;
    }
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setError('Enter a target weight, or clear the field to remove it.');
      return;
    }
    const kg = toKg(parsed, units);
    if (kg < 20 || kg > 400) {
      setError('That target looks wrong — check the number.');
      return;
    }
    await setSettings({ targetWeightKg: Math.round(kg * 1000) / 1000 });
    toast('Target set');
    onClose();
  }

  const direction =
    stats.start && Number.isFinite(Number(value))
      ? toKg(Number(value), units) < stats.start.kg
        ? 'lose'
        : toKg(Number(value), units) > stats.start.kg
          ? 'gain'
          : null
      : null;

  return (
    <Sheet open={open} onClose={onClose} title="Target weight">
      <FieldRow>
        <Label hint={stats.current ? `Now ${toDisplay(stats.current.kg, units).toFixed(1)} ${unitLabel(units)}` : undefined}>
          Target
        </Label>
        <Field
          aria-label="Target weight"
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
        {error ? (
          <ErrorNote>{error}</ErrorNote>
        ) : direction ? (
          <Note>
            {direction === 'lose'
              ? 'Progress will be measured as weight coming down.'
              : 'Progress will be measured as weight going up — right for a muscle-building phase.'}
          </Note>
        ) : (
          <Note>Leave empty to track your weight without a target.</Note>
        )}
      </FieldRow>

      <Button full onClick={save} className="mb-2">
        Save target
      </Button>
    </Sheet>
  );
}
