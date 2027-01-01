import { useMemo } from 'react';
import { Card } from '../components/ui/Card';
import { Icon } from '../components/ui/Icon';
import { OverlayScreen } from '../components/ui/OverlayScreen';
import { useStore } from '../state/store';
import { ACHIEVEMENTS, type AchievementDef } from '../lib/achievements';
import { formatDay } from '../lib/date';

const GROUPS: AchievementDef['group'][] = [
  'Weight', 'Gym', 'Smoke-free', 'Alcohol-free', 'Habits',
];

export function Achievements({ onBack }: { onBack: () => void }) {
  const { data } = useStore();
  const now = useMemo(() => new Date(), []);

  const unlocked = useMemo(
    () => new Map(data.achievements.map((a) => [a.id, a.unlockedAt])),
    [data.achievements],
  );

  const total = ACHIEVEMENTS.length;
  const earned = ACHIEVEMENTS.filter((a) => unlocked.has(a.id)).length;

  return (
    <OverlayScreen title="Achievements" onBack={onBack}>
      <div className="space-y-3 px-4">
        <Card>
          <div className="flex items-baseline gap-2">
            <span className="tnum text-[34px] font-extralight leading-none tracking-[-0.03em]">
              {earned}
            </span>
            <span className="text-[14px] text-muted">of {total} earned</span>
          </div>
          <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-[rgba(201,169,97,0.14)]">
            <div
              className="h-full rounded-full bg-champagne transition-[width] duration-700"
              style={{ width: `${(earned / total) * 100}%` }}
            />
          </div>
        </Card>

        {GROUPS.map((group) => {
          const items = ACHIEVEMENTS.filter((a) => a.group === group);
          if (items.length === 0) return null;
          const groupEarned = items.filter((a) => unlocked.has(a.id)).length;

          return (
            <div key={group}>
              <div className="mb-3 flex items-baseline justify-between px-1 pt-2">
                <h2 className="eyebrow">{group}</h2>
                <span className="tnum text-[11.5px] text-faint">
                  {groupEarned} / {items.length}
                </span>
              </div>
              <Card className="!p-0">
                <ul>
                  {items.map((a, i) => {
                    const at = unlocked.get(a.id);
                    const progress = at ? 1 : (a.progress?.(data, now) ?? 0);
                    return (
                      <li key={a.id}>
                        <div className="flex items-center gap-3.5 px-5 py-3.5">
                          <span
                            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border ${
                              at
                                ? 'border-[rgba(201,169,97,0.35)] bg-champagne-wash text-champagne'
                                : 'border-hairline bg-raised text-faint'
                            }`}
                          >
                            <Icon name={at ? a.icon : 'lock'} size={17} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className={`truncate text-[14.5px] ${at ? 'text-ink' : 'text-muted'}`}>
                              {a.title}
                            </div>
                            <div className="truncate text-[11.5px] text-faint">
                              {at ? `Earned ${formatDay(at.slice(0, 10))}` : a.detail}
                            </div>
                            {!at && progress > 0 && (
                              <div className="mt-1.5 h-[3px] overflow-hidden rounded-full bg-[rgba(255,255,255,0.07)]">
                                <div
                                  className="h-full rounded-full bg-champagne-dim"
                                  style={{ width: `${Math.min(100, progress * 100)}%` }}
                                />
                              </div>
                            )}
                          </div>
                          {at && (
                            <Icon name="check" size={16} strokeWidth={2.2} className="shrink-0 text-champagne" />
                          )}
                        </div>
                        {i < items.length - 1 && <div className="ml-[68px] h-px bg-hairline" />}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </div>
          );
        })}

        <p className="px-2 pb-2 pt-1 text-center text-[11.5px] leading-relaxed text-faint">
          Achievements are earned from what you record. They are not health
          measurements and say nothing about your fitness or wellbeing.
        </p>
      </div>
    </OverlayScreen>
  );
}
