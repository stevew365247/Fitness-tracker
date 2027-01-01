// A small, consistent line-icon set. 1.5px strokes, 24px grid, round caps —
// drawn to sit quietly beside the type rather than compete with it.

export type IconName =
  | 'home' | 'scale' | 'dumbbell' | 'check-circle' | 'chart' | 'settings'
  | 'plus' | 'minus' | 'chevron-right' | 'chevron-left' | 'chevron-down'
  | 'smoke' | 'glass' | 'trophy' | 'edit' | 'trash' | 'close' | 'check'
  | 'calendar' | 'clock' | 'flame' | 'droplet' | 'book' | 'moon' | 'run'
  | 'footprints' | 'apple' | 'download' | 'upload' | 'target' | 'arrow-up'
  | 'arrow-down' | 'dot' | 'heart' | 'sun' | 'lock'
  | 'shield' | 'info' | 'refresh';

const paths: Record<IconName, React.ReactNode> = {
  home: <path d="M3 10.5 12 3l9 7.5M5.5 9.5V20h13V9.5" />,
  scale: (
    <>
      <path d="M3.5 17.5a8.5 8.5 0 1 1 17 0" />
      <path d="m12 17.5 4.2-5.6" />
      <circle cx="12" cy="17.5" r="1.1" fill="currentColor" stroke="none" />
    </>
  ),
  dumbbell: (
    <>
      <rect x="2.2" y="9.2" width="2.8" height="5.6" rx="1.1" />
      <rect x="6" y="6.4" width="3.4" height="11.2" rx="1.3" />
      <rect x="14.6" y="6.4" width="3.4" height="11.2" rx="1.3" />
      <rect x="19" y="9.2" width="2.8" height="5.6" rx="1.1" />
      <path d="M9.4 12h5.2" />
    </>
  ),
  'check-circle': (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.5 12 2.5 2.5 4.5-5" />
    </>
  ),
  chart: <path d="M4 20V4M4 20h16M8 16V11M12.5 16V7M17 16v-6" />,
  settings: (
    <>
      <path d="M3.5 7.5h9.2M17.3 7.5h3.2M3.5 16.5h3.2M11.3 16.5h9.2" />
      <circle cx="15" cy="7.5" r="2.3" />
      <circle cx="9" cy="16.5" r="2.3" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  'chevron-right': <path d="m9.5 5 7 7-7 7" />,
  'chevron-left': <path d="m14.5 5-7 7 7 7" />,
  'chevron-down': <path d="m5 9.5 7 7 7-7" />,
  smoke: (
    <>
      <rect x="2.5" y="14" width="14" height="5" rx="1.2" />
      <path d="M11 14v5M19 14h2.5v5H19" />
      <path d="M15 10.5c2-1 2-3.5 0-4.5M19 11c2.5-1.2 2.5-5 0-6" />
    </>
  ),
  glass: (
    <>
      <path d="M6.8 3.2h10.4v4.1a5.2 5.2 0 0 1-10.4 0V3.2Z" />
      <path d="M12 12.5v7.3M8.4 19.8h7.2" />
    </>
  ),
  trophy: (
    <>
      <path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" />
      <path d="M7 5.5H4.5V7a3 3 0 0 0 3 3M17 5.5h2.5V7a3 3 0 0 1-3 3" />
      <path d="M12 14v3.5M8.5 20.5h7M9.5 20.5c0-1.7 1.1-3 2.5-3s2.5 1.3 2.5 3" />
    </>
  ),
  edit: <path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3ZM14.5 7.5l2 2" />,
  trash: <path d="M4.5 6.5h15M9 6.5V4.5h6v2M6.5 6.5 7.5 20h9l1-13.5M10.5 10v6M13.5 10v6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m5 12.5 4.5 4.5L19 7" />,
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  flame: <path d="M12 3s5.5 4.2 5.5 9.2a5.5 5.5 0 1 1-11 0c0-2 1-3.6 2-4.7.2 1.6 1 2.5 2 2.5 1.5 0 1.5-4 1.5-7Z" />,
  droplet: <path d="M12 3.5c3 3.6 5.5 6.6 5.5 9.6a5.5 5.5 0 1 1-11 0c0-3 2.5-6 5.5-9.6Z" />,
  book: <path d="M4 4.5h6a2.5 2.5 0 0 1 2 2.5v13a2 2 0 0 0-2-1.5H4V4.5ZM20 4.5h-6a2.5 2.5 0 0 0-2 2.5v13a2 2 0 0 1 2-1.5h6V4.5Z" />,
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />,
  run: (
    <>
      <circle cx="15.5" cy="4.8" r="1.9" />
      <path d="m7 21 3-5.5-2.8-3L8.5 7l4 1.8 2.3 2.7 3.2 1M10.2 12.5 5.5 14M13 21l1.6-4.2" />
    </>
  ),
  // A single large footprint: a pair of them is unreadable at 15px.
  footprints: (
    <>
      <ellipse cx="12" cy="5.8" rx="4.1" ry="3.4" fill="currentColor" stroke="none" />
      <path
        d="M8.5 10.8h7c.7 0 1.3.6 1.2 1.3l-.7 6.5a3.9 3.9 0 0 1-7.8 0l-.7-6.5c-.1-.7.4-1.3 1.1-1.3Z"
        fill="currentColor"
        stroke="none"
      />
    </>
  ),
  apple: (
    <>
      <path d="M12 8.4c-1.1-1.1-2.6-1.6-4-1.2-2.2.6-3.5 3-3.2 5.8.4 3.8 2.7 7.6 4.6 7.6.9 0 1.5-.5 2.6-.5s1.7.5 2.6.5c1.9 0 4.2-3.8 4.6-7.6.3-2.8-1-5.2-3.2-5.8-1.4-.4-2.9.1-4 1.2Z" />
      <path d="M12 8.4V5.6M12 5.6c0-1.3 1.1-2.4 2.6-2.4" />
    </>
  ),
  download: <path d="M12 3.5v12M7.5 11l4.5 4.5 4.5-4.5M4.5 20h15" />,
  upload: <path d="M12 16V4M7.5 8.5 12 4l4.5 4.5M4.5 20h15" />,
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  'arrow-up': <path d="M12 19.5v-15M6 10.5 12 4.5l6 6" />,
  'arrow-down': <path d="M12 4.5v15M6 13.5l6 6 6-6" />,
  dot: <circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" />,
  heart: <path d="M12 20s-7.5-4.6-7.5-9.5A4.2 4.2 0 0 1 12 7.8 4.2 4.2 0 0 1 19.5 10.5C19.5 15.4 12 20 12 20Z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M21.5 12h-2M4.5 12h-2M18.4 5.6 17 7M7 17l-1.4 1.4M18.4 18.4 17 17M7 7 5.6 5.6" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3.2 5 5.8v5.4c0 4.2 2.8 7.5 7 9.6 4.2-2.1 7-5.4 7-9.6V5.8Z" />
      <path d="m9.2 12.1 2 2 3.6-4" />
    </>
  ),
  lock: (
    <>
      <rect x="4.5" y="10" width="15" height="10.5" rx="2.5" />
      <path d="M8 10V7.5a4 4 0 0 1 8 0V10" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5.5M12 7.8v.4" />
    </>
  ),
  refresh: <path d="M20 12a8 8 0 1 1-2.6-5.9M20 4v4.5h-4.5" />,
};

interface IconProps {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export function Icon({ name, size = 22, strokeWidth = 1.5, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}
