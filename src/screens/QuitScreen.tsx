import { useMemo, useState } from 'react';
import { Card, SectionTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Empty } from '../components/ui/Empty';
import { Icon, type IconName } from '../components/ui/Icon';
import { OverlayScreen } from '../components/ui/OverlayScreen';
import { Ring } from '../components/ui/Ring';
import { QuitSetupSheet } from '../sheets/QuitSetupSheet';
import { RelapseSheet } from '../sheets/RelapseSheet';
import { useStore } from '../state/store';
import { useNow } from '../lib/hooks';
import { formatGBP } from '../lib/units';
import { MILESTONE_DAYS, MILESTONE_LABELS, nextMilestone, quitStats } from '../lib/stats';
import { dateKey, formatDay } from '../lib/date';
import type { QuitKind } from '../db/schema';

const COPY = {
  smoking: { title: 'Smoke-free', icon: 'smoke' as IconName, verb: 'smoking' },
  alcohol: { title: 'Alcohol-free', icon: 'glass' as IconName, verb: 'drinking' },
};

export function QuitScreen({ kind, onBack }: { kind: QuitKind; onBack: () => void }) {
  const { data, disableQuit } = useStore();
  const now = useNow(1000);
  const copy = COPY[kind];
  const tracker = data.quits.find((q) => q.id === kind);

  const [setup, setSetup] = useState(false);
  const [relapse, setRelapse] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);

  const stats = useMemo(
    () => (tracker && tracker.enabled ? quitStats(tracker, now) : null),
    [tracker, now],
  );

  if (!tracker || !tracker.enabled || !stats) {
    return (
      <OverlayScreen title={copy.title} onBack={onBack}>
        <div className="px-4">
          <Card>
            <Empty
              icon={copy.icon}
              title={`Start your ${copy.title.toLowerCase()} count`}
              body={`Tell the app when you stopped ${copy.verb} and it will count every day from there.`}
              action={<Button onClick={() => setSetup(true)}>Set the date</Button>}
            />
          </Card>
        </div>
        <QuitSetupSheet open={setup} onClose={() => setSetup(false)} kind={kind} />
      </OverlayScreen>
    );
  }

  const next = nextMilestone(stats.days);
  const prevMilestone = [...MILESTONE_DAYS].reverse().find((d) => d <= stats.days) ?? 0;
  const ringProgress = next
    ? (stats.days - prevMilestone) / (next.target - prevMilestone)
    : 1;

  const quitDate = dateKey(new Date(tracker.quitAt));

  return (
    <OverlayScreen
      title={copy.title}
      onBack={onBack}
      action={
        <button
          type="button"
          onClick={() => setSetup(true)}
          aria-label="Edit tracker"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted active:bg-surface active:text-ink"
        >
          <Icon name="edit" size={19} />
        </button>
      }
    >
      <div className="space-y-3 px-4">
        {/* ---------- Live counter ---------- */}
        <Card className="!p-6">
          <div className="flex flex-col items-center">
            <Ring
              progress={ringProgress}
              size={206}
              stroke={9}
              label={
                next
                  ? `${stats.days} days. ${next.target - stats.days} days until ${next.label}.`
                  : `${stats.days} days`
              }
            >
              <div className="eyebrow mb-2">Days</div>
              <div className="tnum text-[60px] font-extralight leading-none tracking-[-0.04em]">
                {stats.days}
              </div>
              <div className="tnum mt-3 text-[13px] text-muted">
                {String(stats.hours).padStart(2, '0')}:{String(stats.minutes).padStart(2, '0')}:
                {String(stats.seconds).padStart(2, '0')}
              </div>
            </Ring>

            <p className="mt-5 text-center text-[12.5px] leading-snug text-faint">
              {next ? (
                <>
                  <span className="text-champagne">{next.target - stats.days}</span>{' '}
                  {next.target - stats.days === 1 ? 'day' : 'days'} until {next.label}
                </>
              ) : (
                'Every milestone reached'
              )}
            </p>
            <p className="mt-1 text-center text-[12px] text-faint">
              Since {formatDay(quitDate)}
            </p>
          </div>
        </Card>

        {/* ---------- Calculators ---------- */}
        {(stats.moneySaved != null || stats.cigsAvoided != null) && (
          <div className={`grid gap-3 ${stats.cigsAvoided != null ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {stats.moneySaved != null && (
              <Card className="!p-4">
                <div className="eyebrow mb-2">Money saved</div>
                <div className="tnum text-[24px] font-light leading-none text-champagne">
                  {formatGBP(Math.floor(stats.moneySaved))}
                </div>
                <div className="mt-1.5 text-[11.5px] text-faint">
                  At {formatGBP(tracker.costPerDay ?? 0)} a day
                </div>
              </Card>
            )}
            {stats.cigsAvoided != null && (
              <Card className="!p-4">
                <div className="eyebrow mb-2">Not smoked</div>
                <div className="tnum text-[24px] font-light leading-none">
                  {stats.cigsAvoided.toLocaleString('en-GB')}
                </div>
                <div className="mt-1.5 text-[11.5px] text-faint">
                  At {tracker.cigsPerDay} a day
                </div>
              </Card>
            )}
          </div>
        )}

        {/* ---------- Best run ---------- */}
        {(stats.relapses > 0 || stats.bestDays > stats.days) && (
          <Card className="!p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="eyebrow mb-1.5">Longest run</div>
                <div className="tnum text-[20px] font-light leading-none">
                  {stats.bestDays} {stats.bestDays === 1 ? 'day' : 'days'}
                </div>
              </div>
              <div className="text-right text-[11.5px] leading-snug text-faint">
                {stats.relapses} previous {stats.relapses === 1 ? 'attempt' : 'attempts'} kept
              </div>
            </div>
          </Card>
        )}

        {/* ---------- Milestones ---------- */}
        <SectionTitle>Milestones</SectionTitle>
        <Card className="!p-0">
          <ul>
            {MILESTONE_DAYS.map((d, i) => {
              const reached = stats.days >= d;
              return (
                <li key={d}>
                  <div className="flex items-center gap-3.5 px-5 py-3.5">
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border ${
                        reached
                          ? 'border-[rgba(201,169,97,0.35)] bg-champagne-wash text-champagne'
                          : 'border-hairline text-faint'
                      }`}
                    >
                      <Icon name={reached ? 'check' : 'lock'} size={14} strokeWidth={reached ? 2.2 : 1.5} />
                    </span>
                    <span className={`flex-1 text-[14.5px] ${reached ? 'text-ink' : 'text-muted'}`}>
                      {MILESTONE_LABELS[d]}
                    </span>
                    <span className="tnum text-[12px] text-faint">
                      {reached ? 'Reached' : `${d - stats.days} to go`}
                    </span>
                  </div>
                  {i < MILESTONE_DAYS.length - 1 && <div className="ml-[60px] h-px bg-hairline" />}
                </li>
              );
            })}
          </ul>
        </Card>

        {/* ---------- Actions ---------- */}
        <div className="space-y-3 pt-2">
          <Button variant="secondary" full onClick={() => setRelapse(true)}>
            <Icon name="refresh" size={17} />
            Restart the counter
          </Button>

          {confirmOff ? (
            <Card className="!border-[rgba(224,104,95,0.25)] !bg-[rgba(224,104,95,0.05)]">
              <p className="mb-3.5 text-[13.5px] leading-snug">
                Turn this tracker off? Your dates are kept, so you can switch it back on later.
              </p>
              <div className="flex gap-2">
                <Button
                  variant="danger"
                  className="min-h-[46px] flex-1"
                  onClick={async () => {
                    await disableQuit(kind);
                    setConfirmOff(false);
                    onBack();
                  }}
                >
                  Turn off
                </Button>
                <Button variant="secondary" className="min-h-[46px] flex-1" onClick={() => setConfirmOff(false)}>
                  Keep
                </Button>
              </div>
            </Card>
          ) : (
            <Button variant="ghost" full onClick={() => setConfirmOff(true)}>
              Turn off this tracker
            </Button>
          )}
        </div>
      </div>

      <QuitSetupSheet open={setup} onClose={() => setSetup(false)} kind={kind} />
      <RelapseSheet open={relapse} onClose={() => setRelapse(false)} kind={kind} />
    </OverlayScreen>
  );
}
