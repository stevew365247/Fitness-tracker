import { useMemo, useState } from 'react';
import { Card, SectionTitle } from '../components/ui/Card';
import { Icon, type IconName } from '../components/ui/Icon';
import { Ring } from '../components/ui/Ring';
import { useStore } from '../state/store';
import { useNow } from '../lib/hooks';
import {
  dateKey, formatDay, parseKey, weekKeys,
} from '../lib/date';
import {
  dayCompletion, gymConsistency, logIndex, quitStats, weightStats, workoutsInWeek,
} from '../lib/stats';
import { formatDelta, formatWeight, unitLabel } from '../lib/units';
import { achievementById } from '../lib/achievements';
import { shouldPromptBackup } from '../lib/backup';
import { WeightSheet } from '../sheets/WeightSheet';
import type { TabId } from '../components/nav/TabBar';
import type { QuitKind } from '../db/schema';

interface Props {
  onNavigate: (tab: TabId) => void;
  onOpenQuit: (kind: QuitKind) => void;
  onOpenSettings: () => void;
  onLogWorkout: () => void;
}

export function Home({ onNavigate, onOpenQuit, onOpenSettings, onLogWorkout }: Props) {
  const { data, setSettings } = useStore();
  const now = useNow(1000);
  const [weightSheet, setWeightSheet] = useState(false);

  const units = data.settings.units;
  const wStats = useMemo(() => weightStats(data.weights, data.settings), [data.weights, data.settings]);
  const today = dateKey(now);

  const nudgeBackup = shouldPromptBackup(
    data.settings,
    {
      weights: data.weights.length,
      workouts: data.workouts.length,
      habitLogs: data.habitLogs.length,
    },
    today,
  );

  return (
    <div className="pb-2">
      <Header now={now} onOpenSettings={onOpenSettings} />

      <div className="space-y-3 px-4">
        {nudgeBackup && (
          <BackupNudge
            onBackUp={onOpenSettings}
            onDismiss={() =>
              void setSettings({ lastBackupPromptAt: new Date().toISOString() })
            }
          />
        )}
        {/* ---------- Weight hero ---------- */}
        <Card
          className="!p-6"
          onClick={() => (wStats.current ? onNavigate('weight') : setWeightSheet(true))}
          label={wStats.current ? 'Open weight journey' : 'Record your first weight'}
        >
          {wStats.current ? (
            <div className="flex flex-col items-center">
              <Ring
                progress={wStats.progress ?? 0}
                size={196}
                stroke={9}
                label={
                  wStats.progress != null
                    ? `${Math.round(wStats.progress * 100)} per cent of the way to your target weight`
                    : 'Current weight'
                }
              >
                <div className="eyebrow mb-2">Current</div>
                <div className="flex items-baseline gap-1">
                  <span className="text-[52px] font-extralight leading-none tracking-[-0.04em]">
                    {formatWeight(wStats.current.kg, units)}
                  </span>
                  <span className="text-[15px] text-muted">{unitLabel(units)}</span>
                </div>
                <div className="mt-2.5 text-[12.5px] text-faint">
                  {formatDay(wStats.current.date, now)}
                </div>
              </Ring>

              <div className="mt-5 grid w-full grid-cols-3 gap-1 border-t border-hairline pt-4">
                <MiniStat label="Start" value={wStats.start ? formatWeight(wStats.start.kg, units) : '—'} />
                <MiniStat
                  label="Change"
                  value={wStats.count > 1 ? formatDelta(wStats.changeKg, units) : '—'}
                  accent={wStats.count > 1}
                />
                <MiniStat
                  label="Target"
                  value={data.settings.targetWeightKg != null
                    ? formatWeight(data.settings.targetWeightKg, units)
                    : 'Not set'}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center py-2 text-center">
              <div className="mb-4 grid h-14 w-14 place-items-center rounded-full border border-hairline bg-raised text-champagne-dim">
                <Icon name="scale" size={24} />
              </div>
              <h2 className="mb-1.5 text-[17px] font-medium tracking-[-0.01em]">Set your baseline</h2>
              <p className="max-w-[250px] text-[13.5px] leading-relaxed text-muted">
                Record today&rsquo;s weight to start your journey.
              </p>
              <div className="mt-5 flex items-center gap-1.5 text-[14px] font-medium text-champagne">
                Record weight
                <Icon name="chevron-right" size={15} strokeWidth={2} />
              </div>
            </div>
          )}
        </Card>

        {/* ---------- Quick actions ---------- */}
        <div className="grid grid-cols-3 gap-3">
          <QuickAction icon="scale" label="Weight" onClick={() => setWeightSheet(true)} />
          <QuickAction icon="dumbbell" label="Workout" onClick={onLogWorkout} />
          <QuickAction icon="check-circle" label="Habits" onClick={() => onNavigate('habits')} />
        </div>

        {/* ---------- Quit counters ---------- */}
        <div className="grid grid-cols-2 gap-3">
          <QuitCard kind="smoking" now={now} onOpen={() => onOpenQuit('smoking')} />
          <QuitCard kind="alcohol" now={now} onOpen={() => onOpenQuit('alcohol')} />
        </div>

        {/* ---------- This week ---------- */}
        <WeekCard today={today} onOpen={() => onNavigate('gym')} />

        {/* ---------- Today's habits ---------- */}
        <TodayCard today={today} onOpen={() => onNavigate('habits')} />

        {/* ---------- Latest achievement ---------- */}
        <LatestAchievement onOpen={() => onNavigate('progress')} />
      </div>

      <WeightSheet open={weightSheet} onClose={() => setWeightSheet(false)} />
    </div>
  );
}

// ---------------------------------------------------------------------------

function Header({ now, onOpenSettings }: { now: Date; onOpenSettings: () => void }) {
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const dateLine = now.toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long',
  });

  return (
    <header className="flex items-start justify-between gap-4 px-5 pb-5 pt-2">
      <div>
        <div className="eyebrow mb-1.5">{dateLine}</div>
        <h1 className="text-[27px] font-light tracking-[-0.025em]">{greeting}</h1>
      </div>
      <button
        type="button"
        onClick={onOpenSettings}
        aria-label="Settings"
        className="-mr-1 mt-0.5 grid h-10 w-10 place-items-center rounded-full text-muted active:bg-surface active:text-ink"
      >
        <Icon name="settings" size={20} />
      </button>
    </header>
  );
}

function MiniStat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="text-center">
      <div className="eyebrow mb-1">{label}</div>
      <div className={`tnum text-[16px] font-light ${accent ? 'text-champagne' : 'text-ink'}`}>
        {value}
      </div>
    </div>
  );
}

function QuickAction({
  icon, label, onClick,
}: { icon: IconName; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="card flex flex-col items-center gap-2 py-4 transition-transform duration-150 active:scale-[0.97] active:bg-raised"
    >
      <span className="text-champagne">
        <Icon name={icon} size={21} />
      </span>
      <span className="text-[12.5px] font-medium">{label}</span>
    </button>
  );
}

function QuitCard({
  kind, now, onOpen,
}: { kind: QuitKind; now: Date; onOpen: () => void }) {
  const { data } = useStore();
  const tracker = data.quits.find((q) => q.id === kind);
  const label = kind === 'smoking' ? 'Smoke-free' : 'Alcohol-free';
  const icon: IconName = kind === 'smoking' ? 'smoke' : 'glass';

  if (!tracker || !tracker.enabled) {
    return (
      <Card onClick={onOpen} label={`Set up ${label} tracker`} className="!p-4">
        <div className="mb-3 text-champagne-dim">
          <Icon name={icon} size={19} />
        </div>
        <div className="eyebrow mb-1.5">{label}</div>
        <div className="flex items-center gap-1 text-[13.5px] text-muted">
          Set up
          <Icon name="chevron-right" size={13} strokeWidth={2} />
        </div>
      </Card>
    );
  }

  const s = quitStats(tracker, now);
  return (
    <Card onClick={onOpen} label={`${label}: ${s.days} days`} className="!p-4">
      <div className="mb-3 text-champagne">
        <Icon name={icon} size={19} />
      </div>
      <div className="eyebrow mb-1.5">{label}</div>
      <div className="flex items-baseline gap-1">
        <span className="tnum text-[28px] font-light leading-none tracking-[-0.03em]">{s.days}</span>
        <span className="text-[12.5px] text-muted">{s.days === 1 ? 'day' : 'days'}</span>
      </div>
      <div className="tnum mt-1.5 text-[12px] text-faint">
        {String(s.hours).padStart(2, '0')}h {String(s.minutes).padStart(2, '0')}m{' '}
        {String(s.seconds).padStart(2, '0')}s
      </div>
    </Card>
  );
}

function WeekCard({ today, onOpen }: { today: string; onOpen: () => void }) {
  const { data } = useStore();
  const goal = data.settings.weeklyWorkoutGoal;
  const thisWeek = workoutsInWeek(data.workouts, today);
  const done = thisWeek.length;
  const days = weekKeys(today);
  const trained = new Set(thisWeek.map((w) => w.date));
  const consistency = gymConsistency(data.workouts, goal, parseKey(today));

  return (
    <Card onClick={onOpen} label="Open gym tracker">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <div className="eyebrow mb-1.5">This week</div>
          <div className="flex items-baseline gap-1.5">
            <span className="tnum text-[26px] font-light leading-none tracking-[-0.03em]">{done}</span>
            <span className="text-[13px] text-muted">of {goal} workouts</span>
          </div>
        </div>
        <Ring progress={goal > 0 ? done / goal : 0} size={48} stroke={4}>
          <Icon name="dumbbell" size={16} className="text-champagne" />
        </Ring>
      </div>

      <div className="flex gap-1.5">
        {days.map((d) => {
          const isTrained = trained.has(d);
          const isToday = d === today;
          const isFuture = d > today;
          return (
            <div key={d} className="flex flex-1 flex-col items-center gap-1.5">
              <div
                className={`h-[34px] w-full rounded-[7px] border transition-colors duration-200 ${
                  isTrained
                    ? 'border-transparent bg-champagne'
                    : isFuture
                      ? 'border-hairline bg-transparent'
                      : 'border-transparent bg-raised'
                } ${isToday && !isTrained ? '!border-[rgba(201,169,97,0.4)]' : ''}`}
              />
              <span className={`text-[10px] ${isToday ? 'text-ink' : 'text-faint'}`}>
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'][days.indexOf(d)]}
              </span>
            </div>
          );
        })}
      </div>

      {data.workouts.length > 0 && (
        <p className="mt-3.5 border-t border-hairline pt-3 text-[12.5px] text-faint">
          {consistency.perWeek.toFixed(1)} per week over the last four weeks
        </p>
      )}
    </Card>
  );
}

function TodayCard({ today, onOpen }: { today: string; onOpen: () => void }) {
  const { data } = useStore();
  const active = data.habits.filter((h) => !h.archived);
  const index = useMemo(() => logIndex(data.habitLogs), [data.habitLogs]);

  if (active.length === 0) {
    return (
      <Card onClick={onOpen} label="Set up habits">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="eyebrow mb-1.5">Daily habits</div>
            <p className="text-[13.5px] text-muted">Choose the habits you want to hold</p>
          </div>
          <Icon name="chevron-right" size={17} className="shrink-0 text-faint" />
        </div>
      </Card>
    );
  }

  const completion = dayCompletion(active, index, today);
  const doneCount = Math.round(completion * active.length);

  return (
    <Card onClick={onOpen} label="Open habits">
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="eyebrow mb-1.5">Today</div>
          <div className="flex items-baseline gap-1.5">
            <span className="tnum text-[26px] font-light leading-none tracking-[-0.03em]">
              {doneCount}
            </span>
            <span className="text-[13px] text-muted">of {active.length} habits</span>
          </div>
        </div>
        <Ring progress={completion} size={48} stroke={4}>
          <span className="tnum text-[12px] font-medium">{Math.round(completion * 100)}</span>
        </Ring>
      </div>
    </Card>
  );
}

function LatestAchievement({ onOpen }: { onOpen: () => void }) {
  const { data } = useStore();
  const latest = useMemo(
    () => [...data.achievements].sort((a, b) => (a.unlockedAt < b.unlockedAt ? 1 : -1))[0],
    [data.achievements],
  );
  if (!latest) return null;
  const def = achievementById(latest.id);
  if (!def) return null;

  return (
    <>
      <SectionTitle>Latest achievement</SectionTitle>
      <Card onClick={onOpen} label="Open progress" className="!p-4">
        <div className="flex items-center gap-3.5">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-[rgba(201,169,97,0.3)] bg-champagne-wash text-champagne">
            <Icon name={def.icon} size={19} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-medium tracking-[-0.01em]">{def.title}</div>
            <div className="truncate text-[12.5px] text-faint">{def.detail}</div>
          </div>
          <Icon name="chevron-right" size={17} className="shrink-0 text-faint" />
        </div>
      </Card>
    </>
  );
}

/**
 * A quiet prompt to back up. Shown at most once a week, and only once there is
 * a meaningful amount of history to lose.
 */
function BackupNudge({ onBackUp, onDismiss }: { onBackUp: () => void; onDismiss: () => void }) {
  return (
    <div
      className="flex items-start gap-3 rounded-[var(--radius-card)] border border-hairline bg-surface px-4 py-3.5"
      style={{ animation: 'fade-up 300ms var(--ease-out) both' }}
    >
      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-champagne-wash text-champagne">
        <Icon name="shield" size={16} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13.5px]">Worth backing up</p>
        <p className="mt-0.5 text-[12px] leading-snug text-faint">
          Your history only exists on this phone.
        </p>
        <div className="mt-2.5 flex gap-4">
          <button
            type="button"
            onClick={onBackUp}
            className="text-[12.5px] text-champagne active:opacity-60"
          >
            Back up now
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="text-[12.5px] text-faint active:opacity-60"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
