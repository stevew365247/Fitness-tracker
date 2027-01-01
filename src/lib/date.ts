// ---------------------------------------------------------------------------
// Local-calendar date helpers. Day arithmetic is anchored at local noon so
// British Summer Time transitions (clocks going forward/back) can never push a
// date onto the wrong day.
// ---------------------------------------------------------------------------

export type DayKey = string; // 'YYYY-MM-DD'

const pad = (n: number) => String(n).padStart(2, '0');

export function dateKey(d: Date): DayKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(now: Date = new Date()): DayKey {
  return dateKey(now);
}

/** Parse 'YYYY-MM-DD' to a Date at LOCAL noon (DST-safe anchor). */
export function parseKey(key: DayKey): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(key: DayKey, n: number): DayKey {
  const d = parseKey(key);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

export function addMonths(key: DayKey, n: number): DayKey {
  const d = parseKey(key);
  const targetMonth = d.getMonth() + n;
  d.setDate(1);
  d.setMonth(targetMonth);
  // Clamp to the last valid day of the target month (31 Mar − 1 month = 28/29 Feb).
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const [, , origDay] = key.split('-').map(Number);
  d.setDate(Math.min(origDay, lastDay));
  return dateKey(d);
}

/** Whole days from a → b (positive when b is later). */
export function daysBetween(a: DayKey, b: DayKey): number {
  const ms = parseKey(b).getTime() - parseKey(a).getTime();
  return Math.round(ms / 86_400_000);
}

/** Monday-start week, the UK convention. */
export function startOfWeek(key: DayKey): DayKey {
  const d = parseKey(key);
  const dow = (d.getDay() + 6) % 7; // Mon = 0 … Sun = 6
  return addDays(key, -dow);
}

export function weekKeys(key: DayKey): DayKey[] {
  const start = startOfWeek(key);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function startOfMonth(key: DayKey): DayKey {
  return `${key.slice(0, 7)}-01`;
}

export function monthKeys(key: DayKey): DayKey[] {
  const d = parseKey(key);
  const count = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const first = startOfMonth(key);
  return Array.from({ length: count }, (_, i) => addDays(first, i));
}

export function isFuture(key: DayKey, now: Date = new Date()): boolean {
  return key > dateKey(now);
}

// --- Formatting (en-GB) ----------------------------------------------------

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DOW_INITIAL = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function dowInitial(key: DayKey): string {
  return DOW_INITIAL[parseKey(key).getDay()];
}

export function dowShort(key: DayKey): string {
  return DOW[parseKey(key).getDay()];
}

/** '14 Mar' — or '14 Mar 2024' when the year differs from now. */
export function formatDay(key: DayKey, now: Date = new Date()): string {
  const d = parseKey(key);
  const base = `${d.getDate()} ${MONTH[d.getMonth()]}`;
  return d.getFullYear() === now.getFullYear() ? base : `${base} ${d.getFullYear()}`;
}

/** '14 Mar' — never a year, for chart axes where space is tight. */
export function formatDayCompact(key: DayKey): string {
  const d = parseKey(key);
  return `${d.getDate()} ${MONTH[d.getMonth()]}`;
}

export function formatMonthLong(key: DayKey): string {
  const d = parseKey(key);
  return `${MONTH_LONG[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatMonthShort(key: DayKey): string {
  return MONTH[parseKey(key).getMonth()];
}

/** 'Today', 'Yesterday', 'Tue 12 Mar'. */
export function formatRelativeDay(key: DayKey, now: Date = new Date()): string {
  const diff = daysBetween(dateKey(now), key);
  if (diff === 0) return 'Today';
  if (diff === -1) return 'Yesterday';
  if (diff === 1) return 'Tomorrow';
  return `${dowShort(key)} ${formatDay(key, now)}`;
}

/** For <input type="datetime-local">, which needs local time with no zone. */
export function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInputValue(value: string): string {
  return new Date(value).toISOString();
}

// --- Elapsed time ----------------------------------------------------------

export interface Elapsed {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** Fractional days, for money/consumption calculators. */
  exactDays: number;
}

export function elapsedSince(iso: string, now: Date = new Date()): Elapsed {
  const totalMs = Math.max(0, now.getTime() - new Date(iso).getTime());
  const totalSeconds = Math.floor(totalMs / 1000);
  return {
    totalMs,
    days: Math.floor(totalSeconds / 86_400),
    hours: Math.floor(totalSeconds / 3_600) % 24,
    minutes: Math.floor(totalSeconds / 60) % 60,
    seconds: totalSeconds % 60,
    exactDays: totalMs / 86_400_000,
  };
}
