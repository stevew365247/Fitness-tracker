import { useCallback, useEffect, useRef, useState } from 'react';
import { TabBar, type TabId } from './components/nav/TabBar';
import { Home } from './screens/Home';
import { Weight } from './screens/Weight';
import { QuitScreen } from './screens/QuitScreen';
import { Placeholder } from './screens/Placeholder';
import { useStore } from './state/store';
import { pushLayer } from './lib/backstack';
import type { QuitKind } from './db/schema';

/** Full-screen views that sit above the tabs. */
type Overlay = { kind: 'settings' } | { kind: 'quit'; which: QuitKind } | null;

export function App() {
  const { ready } = useStore();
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
            onLogWorkout={() => changeTab('gym')}
          />
        )}
        {tab === 'weight' && <Weight />}
        {tab === 'gym' && (
          <Placeholder icon="dumbbell" title="Gym tracker" body="Workout logging, templates and records arrive in Stage 4." />
        )}
        {tab === 'habits' && (
          <Placeholder icon="check-circle" title="Habits" body="One-tap habit tracking arrives in Stage 5." />
        )}
        {tab === 'progress' && (
          <Placeholder icon="chart" title="Progress" body="Combined statistics and achievements arrive in Stage 5." />
        )}
      </main>

      <TabBar tab={tab} onChange={changeTab} />

      {overlay?.kind === 'settings' && (
        <Placeholder icon="settings" title="Settings" body="Arrives with backup and restore." />
      )}
      {overlay?.kind === 'quit' && (
        <QuitScreen kind={overlay.which} onBack={() => setOverlay(null)} />
      )}
    </div>
  );
}
