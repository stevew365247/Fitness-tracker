import { useEffect, useMemo, useRef, useState } from 'react';
import { Sheet } from '../components/ui/Sheet';
import { Icon } from '../components/ui/Icon';
import { useStore } from '../state/store';
import { exerciseNames, lastPerformance } from '../lib/stats';
import { formatRelativeDay } from '../lib/date';

interface Props {
  open: boolean;
  onClose: () => void;
  onPick: (name: string) => void;
}

export function ExercisePickerSheet({ open, onClose, onPick }: Props) {
  const { data } = useStore();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) setQuery('');
  }, [open]);

  const names = useMemo(
    () => exerciseNames(data.sets, data.workouts),
    [data.sets, data.workouts],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return names;
    return names.filter((n) => n.toLowerCase().includes(q));
  }, [names, query]);

  const exactMatch = filtered.some((n) => n.toLowerCase() === query.trim().toLowerCase());
  const canCreate = query.trim().length > 0 && !exactMatch;

  function pick(name: string) {
    onPick(name);
    onClose();
  }

  return (
    <Sheet open={open} onClose={onClose} title="Add exercise">
      <div className="mb-4 flex h-[54px] items-center gap-2 rounded-2xl border border-hairline bg-raised px-4">
        <Icon name="plus" size={17} className="shrink-0 text-faint" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          placeholder="Search or type a new exercise"
          aria-label="Exercise name"
          maxLength={50}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && query.trim()) pick(query.trim());
          }}
          className="w-full bg-transparent text-[16px] outline-none placeholder:text-faint"
        />
      </div>

      {canCreate && (
        <button
          type="button"
          onClick={() => pick(query.trim())}
          className="mb-3 flex w-full items-center gap-3 rounded-2xl border border-[rgba(201,169,97,0.3)] bg-champagne-wash px-4 py-3.5 text-left active:opacity-70"
        >
          <Icon name="plus" size={17} className="shrink-0 text-champagne" />
          <span className="truncate text-[15px]">
            Add <span className="font-medium">{query.trim()}</span>
          </span>
        </button>
      )}

      {filtered.length > 0 ? (
        <ul className="mb-2 overflow-hidden rounded-2xl border border-hairline">
          {filtered.map((name, i) => {
            const last = lastPerformance(name, data.sets, data.workouts);
            return (
              <li key={name}>
                <button
                  type="button"
                  onClick={() => pick(name)}
                  className="flex w-full items-center gap-3 bg-surface px-4 py-3.5 text-left active:bg-raised"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px]">{name}</div>
                    {last && (
                      <div className="truncate text-[12px] text-faint">
                        {formatRelativeDay(last.date)} · {last.sets.length}{' '}
                        {last.sets.length === 1 ? 'set' : 'sets'} · top {Math.max(...last.sets.map((s) => s.kg))} kg
                      </div>
                    )}
                  </div>
                  <Icon name="chevron-right" size={15} className="shrink-0 text-faint" />
                </button>
                {i < filtered.length - 1 && <div className="ml-4 h-px bg-hairline" />}
              </li>
            );
          })}
        </ul>
      ) : (
        !canCreate && (
          <p className="py-8 text-center text-[13.5px] text-faint">
            Type the name of your first exercise.
          </p>
        )
      )}
    </Sheet>
  );
}
