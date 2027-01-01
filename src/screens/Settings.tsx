import { useRef, useState } from 'react';
import { Button } from '../components/ui/Button';
import { Card, SectionTitle } from '../components/ui/Card';
import { ErrorNote, Field, FieldRow, Label, Note } from '../components/ui/Field';
import { Icon } from '../components/ui/Icon';
import { OverlayScreen } from '../components/ui/OverlayScreen';
import { Segmented } from '../components/ui/Segmented';
import { Sheet } from '../components/ui/Sheet';
import { useToast } from '../components/ui/Toast';
import { SCHEMA_VERSION } from '../db/schema';
import { formatRelativeDay } from '../lib/date';
import {
  backupFilename, downloadBackup, parseBackup, serialiseBackup, type ParseResult,
} from '../lib/backup';
import { useStore } from '../state/store';

export function Settings({ onBack }: { onBack: () => void }) {
  const { data, persisted, setSettings, replaceAll, eraseAll } = useStore();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [pending, setPending] = useState<ParseResult | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [erasing, setErasing] = useState(false);
  const [eraseWord, setEraseWord] = useState('');

  const counts = {
    weights: data.weights.length,
    workouts: data.workouts.length,
    sets: data.sets.length,
    habits: data.habits.filter((h) => !h.archived).length,
    habitLogs: data.habitLogs.length,
  };
  const hasAnything =
    counts.weights + counts.workouts + counts.habitLogs + data.quits.length > 0;

  async function backUpNow() {
    const json = serialiseBackup(data);
    downloadBackup(json, backupFilename());
    await setSettings({ lastBackupAt: new Date().toISOString() });
    toast('Backup saved to your downloads', { icon: 'download' });
  }

  async function onFile(file: File) {
    setReadError(null);
    try {
      const text = await file.text();
      const result = parseBackup(text);
      if (!result.ok) {
        setReadError(result.error ?? 'That file could not be read.');
        return;
      }
      setPending(result);
    } catch {
      setReadError('That file could not be opened. Try choosing it again.');
    }
  }

  async function confirmRestore() {
    if (!pending?.data) return;
    await replaceAll(pending.data);
    setPending(null);
    toast('Everything restored from the backup', { icon: 'check' });
  }

  async function confirmErase() {
    await eraseAll();
    setErasing(false);
    setEraseWord('');
    toast('All data erased');
    onBack();
  }

  return (
    <OverlayScreen title="Settings" onBack={onBack}>
      <div className="space-y-7 px-4">
        {/* ------------------------------------------------------ units --- */}
        <section>
          <SectionTitle>Units</SectionTitle>
          <Card>
            <Segmented
              value={data.settings.units}
              onChange={(u) => void setSettings({ units: u as 'kg' | 'lb' })}
              options={[
                { value: 'kg', label: 'Kilograms' },
                { value: 'lb', label: 'Pounds' },
              ]}
            />
            <Note className="mt-3">
              Weights are always stored in kilograms, so switching back and forth
              never changes what you recorded.
            </Note>
          </Card>
        </section>

        {/* ----------------------------------------------------- backup --- */}
        <section>
          <SectionTitle>Your data</SectionTitle>
          <Card className="space-y-4">
            <div>
              <p className="text-[14px]">
                {data.settings.lastBackupAt
                  ? `Last backed up ${formatRelativeDay(data.settings.lastBackupAt.slice(0, 10)).toLowerCase()}`
                  : 'Never backed up'}
              </p>
              <Note className="mt-1">
                {hasAnything
                  ? `${counts.weights} weights · ${counts.workouts} workouts · ${counts.sets} sets · ${counts.habitLogs} habit entries`
                  : 'Nothing recorded yet.'}
              </Note>
            </div>

            <Button onClick={() => void backUpNow()} disabled={!hasAnything}>
              <Icon name="download" size={17} />
              Back up now
            </Button>

            <div>
              <Button variant="secondary" onClick={() => fileRef.current?.click()}>
                <Icon name="upload" size={17} />
                Restore from a backup
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                className="sr-only"
                aria-label="Choose a backup file"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  // Reset so choosing the same file twice still fires a change.
                  e.target.value = '';
                  if (file) void onFile(file);
                }}
              />
              {readError && <ErrorNote className="mt-2">{readError}</ErrorNote>}
            </div>

            <Note>
              A backup is a single file saved to your phone’s downloads. Keep a
              copy somewhere else — the app cannot recover anything on its own.
            </Note>
          </Card>
        </section>

        {/* ---------------------------------------------------- storage --- */}
        <section>
          <SectionTitle>Storage</SectionTitle>
          <Card>
            <div className="flex items-start gap-3">
              <span
                className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ${
                  persisted ? 'bg-champagne-wash text-champagne' : 'bg-raised text-muted'
                }`}
              >
                <Icon name={persisted ? 'shield' : 'info'} size={16} />
              </span>
              <div>
                <p className="text-[14px]">
                  {persisted ? 'Protected storage' : 'Standard storage'}
                </p>
                <Note className="mt-1">
                  {persisted
                    ? 'Android has agreed not to clear this app’s data to free up space. Installing it to your home screen keeps it that way.'
                    : 'Android may clear this app’s data if the phone runs very low on space. Installing it to your home screen makes that far less likely. Back up either way.'}
                </Note>
              </div>
            </div>
          </Card>
        </section>

        {/* ------------------------------------------------------ about --- */}
        <section>
          <SectionTitle>About</SectionTitle>
          <Card className="space-y-3">
            <Row label="Version" value={`1.0 · data format ${SCHEMA_VERSION}`} />
            <Row label="Accounts" value="None" />
            <Row label="Sent anywhere" value="Nothing" />
            <Note className="border-t border-hairline pt-3">
              Everything you record stays on this phone. There is no account, no
              server and no tracking of any kind. Nothing here is a medical
              measurement.
            </Note>
          </Card>
        </section>

        {/* ------------------------------------------------------ erase --- */}
        <section>
          <SectionTitle>Erase</SectionTitle>
          <Card>
            <Button variant="danger" onClick={() => setErasing(true)} disabled={!hasAnything}>
              Erase everything
            </Button>
            <Note className="mt-3">
              Permanently deletes every weight, workout, habit and counter on this
              phone. It cannot be undone.
            </Note>
          </Card>
        </section>
      </div>

      {/* --------------------------------------------- restore confirm --- */}
      <Sheet open={pending !== null} onClose={() => setPending(null)} title="Restore this backup?">
        {pending?.summary && (
          <div className="space-y-4">
            <Card className="space-y-2 bg-raised">
              {pending.summary.exportedAt && (
                <Row
                  label="Made"
                  value={new Date(pending.summary.exportedAt).toLocaleDateString('en-GB', {
                    day: 'numeric', month: 'long', year: 'numeric',
                  })}
                />
              )}
              <Row label="Weights" value={String(pending.summary.weights)} />
              <Row label="Workouts" value={String(pending.summary.workouts)} />
              <Row label="Sets" value={String(pending.summary.sets)} />
              <Row label="Habits" value={String(pending.summary.habits)} />
              <Row label="Habit entries" value={String(pending.summary.habitLogs)} />
            </Card>

            <ErrorNote>
              This replaces everything currently on this phone
              {hasAnything
                ? ` — your ${counts.weights} weights and ${counts.workouts} workouts will be gone.`
                : '.'}
            </ErrorNote>

            <Button variant="danger" onClick={() => void confirmRestore()}>
              Replace everything with this backup
            </Button>
            <Button variant="ghost" onClick={() => setPending(null)}>
              Cancel
            </Button>
          </div>
        )}
      </Sheet>

      {/* ----------------------------------------------- erase confirm --- */}
      <Sheet
        open={erasing}
        onClose={() => { setErasing(false); setEraseWord(''); }}
        title="Erase everything?"
      >
        <div className="space-y-4">
          <ErrorNote>
            This deletes {counts.weights} weights, {counts.workouts} workouts and{' '}
            {counts.habitLogs} habit entries from this phone for good. There is no
            undo and no copy anywhere else.
          </ErrorNote>

          <Button variant="secondary" onClick={() => void backUpNow()}>
            <Icon name="download" size={17} />
            Back up first
          </Button>

          <FieldRow>
            <Label>Type ERASE to confirm</Label>
            <Field
              aria-label="Type ERASE to confirm"
              type="text"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              placeholder="ERASE"
              value={eraseWord}
              onChange={(e) => setEraseWord(e.target.value)}
            />
          </FieldRow>

          <Button
            variant="danger"
            disabled={eraseWord.trim().toUpperCase() !== 'ERASE'}
            onClick={() => void confirmErase()}
          >
            Erase everything
          </Button>
          <Button variant="ghost" onClick={() => { setErasing(false); setEraseWord(''); }}>
            Cancel
          </Button>
        </div>
      </Sheet>
    </OverlayScreen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-[13.5px] text-muted">{label}</span>
      <span className="tnum text-[13.5px]">{value}</span>
    </div>
  );
}
