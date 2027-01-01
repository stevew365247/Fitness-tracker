import { useCallback, useEffect, useRef, useState } from 'react';
import { TabBar, type TabId } from './components/nav/TabBar';
import { Home } from './screens/Home';
import { Weight } from './screens/Weight';
import { Gym } from './screens/Gym';
import { Records } from './screens/Records';
import { Habits } from './screens/Habits';
import { Progress } from './screens/Progress';
import { Achievements } from './screens/Achievements';
import { WorkoutLogger } from './screens/WorkoutLogger';
import { QuitScreen } from './screens/QuitScreen';
import { Settings } from './screens/Settings';
import { useStore } from './state/store';
import { useToast } from './components/ui/Toast';
import { achievementById } from './lib/achievements';
import { pushLayer } from './lib/backstack';
import type { QuitKind } from './db/schema';

/** Full-screen views that sit above the tabs. */
type Overlay =
  | { kind: 'settings' }
  | { kind: 'quit'; which: QuitKind }
  | { kind: 'records' }
  | { kind: 'achievements' }
  | { kind: 'logger'; workoutId?: string; templateId?: string }
  | null;

export function App() {
  const { ready } = useStore();
  useAchievementToasts();
  const [tab, setTab] = useState<TabId>('home');
  const [overlay, setOverlay] = useState<Overlay>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Android back gesture closes an overlay before leaving the app.
  useEffect(() => {
    if (!overlay) return;
    return pushLayer(() => setOverlay(null));
  }, [overlay]);

  const changeTab = useCallback((t: TabId) => {
    setTab(t);
    scrollRef.current?.scrollTo({ top: 0 });
  }, []);

  if (!ready) {
    return (
      <div className="grid min-h-dvh place-items-center" style={{ animation: 'fade-in 400ms 200ms both' }}>
        <div className="h-8 w-8 rounded-full border-2 border-hairline border-t-champagne" 
             style={{ animation: 'spin 900ms linear infinite' }} />
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-dvh max-w-[520px]">
      <main
        ref={scrollRef}
        key={tab}
        className="pb-[84px] pt-[max(env(safe-area-inset-top,0px),8px)]"
        style={{ animation: 'fade-in 220ms var(--ease-out)' }}
      >
        {tab === 'home' && (
          <Home
            onNavigate={changeTab}
            onOpenQuit={(which) => setOverlay({ kind: 'quit', which })}
            onOpenSettings={() => setOverlay({ kind: 'settings' })}
            onLogWorkout={() => setOverlay({ kind: 'logger' })}
          />
        )}
        {tab === 'weight' && <Weight />}
        {tab === 'gym' && (
          <Gym
            onLog={(opts) => setOverlay({ kind: 'logger', ...opts })}
            onOpenRecords={() => setOverlay({ kind: 'records' })}
          />
        )}
        {tab === 'habits' && <Habits />}
        {tab === 'progress' && (
          <Progress onOpenAchievements={() => setOverlay({ kind: 'achievements' })} />
        )}
      </main>

      <TabBar tab={tab} onChange={changeTab} />

      {overlay?.kind === 'settings' && <Settings onBack={() => setOverlay(null)} />}
      {overlay?.kind === 'quit' && (
        <QuitScreen kind={overlay.which} onBack={() => setOverlay(null)} />
      )}
      {overlay?.kind === 'records' && <Records onBack={() => setOverlay(null)} />}
      {overlay?.kind === 'achievements' && <Achievements onBack={() => setOverlay(null)} />}
      {overlay?.kind === 'logger' && (
        <WorkoutLogger
          workoutId={overlay.workoutId}
          templateId={overlay.templateId}
          onClose={() => setOverlay(null)}
        />
      )}
    </div>
  );
}

/**
 * Announces achievements as they are earned. Deliberately a toast rather than a
 * full-screen celebration — it should acknowledge the moment, not interrupt it.
 */
function useAchievementToasts() {
  const { justUnlocked, clearJustUnlocked } = useStore();
  const { toast } = useToast();

  useEffect(() => {
    if (justUnlocked.length === 0) return;
    const first = achievementById(justUnlocked[0]);
    toast(
      justUnlocked.length === 1
        ? `Earned — ${first?.title ?? 'Achievement'}`
        : `${justUnlocked.length} achievements earned`,
      { icon: 'trophy' },
    );
    clearJustUnlocked();
  }, [justUnlocked, toast, clearJustUnlocked]);
}
