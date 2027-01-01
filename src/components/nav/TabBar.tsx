import { Icon, type IconName } from '../ui/Icon';

export type TabId = 'home' | 'weight' | 'gym' | 'habits' | 'progress';

const TABS: { id: TabId; label: string; icon: IconName }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'weight', label: 'Weight', icon: 'scale' },
  { id: 'gym', label: 'Gym', icon: 'dumbbell' },
  { id: 'habits', label: 'Habits', icon: 'check-circle' },
  { id: 'progress', label: 'Progress', icon: 'chart' },
];

export function TabBar({ tab, onChange }: { tab: TabId; onChange: (t: TabId) => void }) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-[rgba(10,10,11,0.88)] backdrop-blur-xl"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
      aria-label="Main"
    >
      <ul className="mx-auto flex max-w-[520px]">
        {TABS.map((t) => {
          const active = t.id === tab;
          return (
            <li key={t.id} className="flex-1">
              <button
                type="button"
                onClick={() => onChange(t.id)}
                aria-current={active ? 'page' : undefined}
                className="flex h-[60px] w-full flex-col items-center justify-center gap-1 active:opacity-60"
              >
                <span className={`transition-colors duration-200 ${active ? 'text-champagne' : 'text-faint'}`}>
                  <Icon name={t.icon} size={21} strokeWidth={active ? 1.8 : 1.5} />
                </span>
                <span
                  className={`text-[10px] font-medium tracking-[0.02em] transition-colors duration-200 ${
                    active ? 'text-ink' : 'text-faint'
                  }`}
                >
                  {t.label}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
