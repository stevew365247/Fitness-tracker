import { useEffect, useState } from 'react';
import { Sheet } from '../components/ui/Sheet';
import { Button } from '../components/ui/Button';
import { ErrorNote, Field, FieldRow, Label, Note } from '../components/ui/Field';
import { useToast } from '../components/ui/Toast';
import { useStore } from '../state/store';
import { fromLocalInputValue, toLocalInputValue } from '../lib/date';
import type { QuitKind } from '../db/schema';

interface Props {
  open: boolean;
  onClose: () => void;
  kind: QuitKind;
}

export function RelapseSheet({ open, onClose, kind }: Props) {
  const { resetQuit } = useStore();
  const { toast } = useToast();
  const [when, setWhen] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setWhen(toLocalInputValue(new Date().toISOString()));
  }, [open]);

  async function restart() {
    if (!when) {
      setError('Choose when the new count starts.');
      return;
    }
    const quitAt = fromLocalInputValue(when);
    if (new Date(quitAt).getTime() > Date.now()) {
      setError('That is in the future — choose a moment that has already passed.');
      return;
    }
    await resetQuit(kind, quitAt, true);
    toast('Counter restarted');
    onClose();
  }

  const label = kind === 'smoking' ? 'smoke-free' : 'alcohol-free';

  return (
    <Sheet open={open} onClose={onClose} title="Restart the counter">
      <p className="mb-5 text-[13.5px] leading-relaxed text-muted">
        Your current run ends here and the counter starts again. The streak you just
        finished is kept, so your longest {label} run is never lost.
      </p>

      <FieldRow>
        <Label>New start</Label>
        <Field
          aria-label="New start date and time"
          type="datetime-local"
          value={when}
          max={toLocalInputValue(new Date().toISOString())}
          onChange={(e) => {
            setWhen(e.target.value);
            setError(null);
          }}
        />
        <Note>Usually now — change it if you started again earlier.</Note>
        {error && <ErrorNote>{error}</ErrorNote>}
      </FieldRow>

      <Button full onClick={restart} className="mb-2">
        Restart counter
      </Button>
      <Button variant="ghost" full onClick={onClose}>
        Cancel
      </Button>
    </Sheet>
  );
}
