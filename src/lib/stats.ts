import type {
  ExerciseSet,
  Habit,
  HabitLog,
  QuitTracker,
  Settings,
  WeightEntry,
  Workout,
} from '../db/schema';
import {
  addDays,
  dateKey,
  daysBetween,
  elapsedSince,
  monthKeys,
  startOfWeek,
  todayKey,
  weekKeys,
  type DayKey,
} from './date';

// --- Weight ----------------------------------------------------------------

export function sortWeights(weights: WeightEntry[]): WeightEntry[] {
  return [...weights].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export interface WeightStats {
  count: number;
  start: WeightEntry | null;
  current: WeightEntry | null;
  highest: WeightEntry | null;
  lowest: WeightEntry | null;
  /** Current − start, in kg. Negative means weight lost. */
  changeKg: number;
  /** Signed kg still to go to reach the target; null when no target set. */
  toTargetKg: number | null;
  /** 0–1 progress from start to target; null when no target or no entries. */
  progress: number | null;
  /** 'loss' when the target is below the start, 'gain' when above. */
  direction: 'loss' | 'gain' | 'none';
  /** Mean kg change per week over the trailing 28 days; null when too few points. */
  weeklyRateKg: number | null;
}

export function weightStats(weights: WeightEntry[], settings: Settings): WeightStats {
  const sorted = sortWeights(weights);
  const start = sorted[0] ?? null;
  const current = sorted[sorted.length - 1] ?? null;
  const target = settings.targetWeightKg;

  let highest: WeightEntry | null = null;
  let lowest: WeightEntry | null = null;
  for (const w of sorted) {
    if (!highest || w.kg > highest.kg) highest = w;
    if (!lowest || w.kg < lowest.kg) lowest = w;
  }

  const changeKg = start && current ? current.kg - start.kg : 0;

  let direction: WeightStats['direction'] = 'none';
  if (target != null && start) {
    if (target < start.kg) direction = 'loss';
    else if (target > start.kg) direction = 'gain';
  }

  let progress: number | null = null;
  let toTargetKg: number | null = null;
  if (target != null && current) {
    toTargetKg = target - current.kg;
    if (start) {
      const span = target - start.kg;
      progress = span === 0 ? 1 : clamp01((current.kg - start.kg) / span);
    }
  }

  return {
    count: sorted.length,
    start,
    current,
    highest,
    lowest,
    changeKg,
    toTargetKg,
    progress,
    direction,
    weeklyRateKg: trailingWeeklyRate(sorted),
  };
}

function trailingWeeklyRate(sorted: WeightEntry[]): number | null {
  if (sorted.length < 2) return null;
  const last = sorted[sorted.length - 1];
  const cutoff = addDays(last.date, -28);
  const window = sorted.filter((w) => w.date >= cutoff);
  if (window.length < 2) return null;
  const first = window[0];
  const days = daysBetween(first.date, last.date);
  if (days <= 0) return null;
  return ((last.kg - first.kg) / days) * 7;
}

export function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}

// --- Quit trackers ---------------------------------------------------------

export interface QuitStats {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  exactDays: number;
  moneySaved: number | null;
  cigsAvoided: number | null;
  /** Longest streak ever, in whole days, including the current one. */
  bestDays: number;
  relapses: number;
}

export function quitStats(tracker: QuitTracker, now: Date = new Date()): QuitStats {
  const e = elapsedSince(tracker.quitAt, now);
  const pastBest = tracker.history.reduce((best, p) => {
    const ms = new Date(p.to).getTime() - new Date(p.from).getTime();
    return Math.max(best, Math.floor(ms / 86_400_000));
  }, 0);

  return {
    days: e.days,
    hours: e.hours,
    minutes: e.minutes,
    seconds: e.seconds,
    exactDays: e.exactDays,
    moneySaved: tracker.costPerDay != null ? tracker.costPerDay * e.exactDays : null,
    cigsAvoided: tracker.cigsPerDay != null ? Math.floor(tracker.cigsPerDay * e.exactDays) : null,
    bestDays: Math.max(pastBest, e.days),
    relapses: tracker.history.length,
  };
}

/** Milestone ladder, in days. Shared by both quit trackers. */
export const MILESTONE_DAYS = [1, 3, 7, 14, 30, 60, 90, 180, 365] as const;

export const MILESTONE_LABELS: Record<number, string> = {
  1: '24 hours',
  3: '3 days',
  7: '1 week',
  14: '2 weeks',
  30: '1 month',
  60: '2 months',
  90: '3 months',
  180: '6 months',
  365: '1 year',
};

export function nextMilestone(days: number): { target: number; label: string } | null {
  const next = MILESTONE_DAYS.find((d) => d > days);
  return next ? { target: next, label: MILESTONE_LABELS[next] } : null;
}

// --- Workouts --------------------------------------------------------------

export function workoutsInWeek(workouts: Workout[], key: DayKey = todayKey()): Workout[] {
  const days = new Set(weekKeys(key));
  return workouts.filter((w) => days.has(w.date));
}

export function workoutsBetween(workouts: Workout[], from: DayKey, to: DayKey): Workout[] {
  return workouts.filter((w) => w.date >= from && w.date <= to);
}

/** Workouts per week averaged over the trailing 4 complete-ish weeks, 0–1 of goal. */
export function gymConsistency(
  workouts: Workout[],
  goalPerWeek: number,
  now: Date = new Date(),
): { ratio: number; perWeek: number; weeks: number[] } {
  const thisWeekStart = startOfWeek(dateKey(now));
  const weeks: number[] = [];
  for (let i = 3; i >= 0; i--) {
    const start = addDays(thisWeekStart, -7 * i);
    const end = addDays(start, 6);
    weeks.push(workoutsBetween(workouts, start, end).length);
  }
  const perWeek = weeks.reduce((a, b) => a + b, 0) / weeks.length;
  return { ratio: goalPerWeek > 0 ? clamp01(perWeek / goalPerWeek) : 0, perWeek, weeks };
}

export interface PersonalRecord {
  exercise: string;
  kg: number;
  reps: number;
  /** Epley one-rep-max estimate, used only for ranking — never shown as a lift. */
  score: number;
  date: DayKey;
  workoutId: string;
}

/** Heaviest single set per exercise, ranked by estimated 1RM. */
export function personalRecords(sets: ExerciseSet[], workouts: Workout[]): PersonalRecord[] {
  const dateOf = new Map(workouts.map((w) => [w.id, w.date]));
  const best = new Map<string, PersonalRecord>();

  for (const s of sets) {
    if (s.kg <= 0 || s.reps <= 0) continue;
    const date = dateOf.get(s.workoutId);
    if (!date) continue;
    const score = s.kg * (1 + s.reps / 30);
    const key = s.exercise.trim().toLowerCase();
    const existing = best.get(key);
    if (!existing || score > existing.score) {
      best.set(key, {
        exercise: s.exercise.trim(),
        kg: s.kg,
        reps: s.reps,
        score,
        date,
        workoutId: s.workoutId,
      });
    }
  }
  return [...best.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function totalVolumeKg(sets: ExerciseSet[]): number {
  return sets.reduce((sum, s) => sum + s.kg * s.reps, 0);
}

// --- Habits ----------------------------------------------------------------

export function logKey(habitId: string, date: DayKey): string {
  return `${habitId}|${date}`;
}

export function logIndex(logs: HabitLog[]): Map<string, HabitLog> {
  return new Map(logs.map((l) => [l.id, l]));
}

export function isHabitDone(habit: Habit, log: HabitLog | undefined): boolean {
  if (!log || log.value <= 0) return false;
  if (habit.type === 'check') return log.value >= 1;
  return log.value >= (habit.target ?? 1);
}

/** Fraction of active habits completed on a given day. */
export function dayCompletion(habits: Habit[], logs: Map<string, HabitLog>, date: DayKey): number {
  const active = habits.filter((h) => !h.archived && h.createdAt.slice(0, 10) <= date);
  if (active.length === 0) return 0;
  const done = active.filter((h) => isHabitDone(h, logs.get(logKey(h.id, date)))).length;
  return done / active.length;
}

/**
 * Consecutive days completed, counting back from today. Today not yet done
 * does not break the streak — yesterday is then the anchor.
 */
export function habitStreak(
  habit: Habit,
  logs: Map<string, HabitLog>,
  now: Date = new Date(),
): number {
  const today = dateKey(now);
  let cursor = today;
  if (!isHabitDone(habit, logs.get(logKey(habit.id, today)))) {
    cursor = addDays(today, -1);
  }
  let streak = 0;
  const floor = habit.createdAt.slice(0, 10);
  while (cursor >= floor && isHabitDone(habit, logs.get(logKey(habit.id, cursor)))) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function bestHabitStreak(habit: Habit, logs: HabitLog[]): number {
  const done = logs
    .filter((l) => l.habitId === habit.id && isHabitDone(habit, l))
    .map((l) => l.date)
    .sort();
  let best = 0;
  let run = 0;
  let prev: DayKey | null = null;
  for (const d of done) {
    run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export function completionRate(
  habits: Habit[],
  logs: HabitLog[],
  from: DayKey,
  to: DayKey,
): number {
  const index = logIndex(logs);
  let total = 0;
  let sum = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    sum += dayCompletion(habits, index, d);
    total++;
    if (total > 400) break; // guard
  }
  return total === 0 ? 0 : sum / total;
}

// --- Exercise history ------------------------------------------------------

export interface PerformedSet {
  reps: number;
  kg: number;
}

/**
 * Exercise names that have been used, most recently used first. Feeds the
 * autocomplete so a name is usually one tap rather than typed out.
 */
export function exerciseNames(sets: ExerciseSet[], workouts: Workout[]): string[] {
  const dateOf = new Map(workouts.map((w) => [w.id, w.date]));
  const lastUsed = new Map<string, { name: string; date: DayKey }>();
  for (const s of sets) {
    const date = dateOf.get(s.workoutId);
    if (!date) continue;
    const key = s.exercise.trim().toLowerCase();
    const existing = lastUsed.get(key);
    if (!existing || date > existing.date) {
      lastUsed.set(key, { name: s.exercise.trim(), date });
    }
  }
  return [...lastUsed.values()]
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .map((e) => e.name);
}

/**
 * What you did for this exercise the last time you trained it — the numbers a
 * new session should start from, so logging is adjusting rather than typing.
 */
export function lastPerformance(
  exercise: string,
  sets: ExerciseSet[],
  workouts: Workout[],
  excludeWorkoutId?: string,
): { date: DayKey; sets: PerformedSet[] } | null {
  const target = exercise.trim().toLowerCase();
  if (!target) return null;
  const dateOf = new Map(workouts.map((w) => [w.id, w.date]));

  const byWorkout = new Map<string, ExerciseSet[]>();
  for (const s of sets) {
    if (s.exercise.trim().toLowerCase() !== target) continue;
    if (excludeWorkoutId && s.workoutId === excludeWorkoutId) continue;
    if (!dateOf.has(s.workoutId)) continue;
    const list = byWorkout.get(s.workoutId) ?? [];
    list.push(s);
    byWorkout.set(s.workoutId, list);
  }
  if (byWorkout.size === 0) return null;

  let bestId: string | null = null;
  let bestDate = '';
  for (const id of byWorkout.keys()) {
    const d = dateOf.get(id)!;
    if (d > bestDate) {
      bestDate = d;
      bestId = id;
    }
  }
  const chosen = byWorkout.get(bestId!)!;
  return {
    date: bestDate,
    sets: [...chosen]
      .sort((a, b) => a.order - b.order)
      .map((s) => ({ reps: s.reps, kg: s.kg })),
  };
}

/** Every recorded session of one exercise, newest first. */
export function exerciseSessions(
  exercise: string,
  sets: ExerciseSet[],
  workouts: Workout[],
): { date: DayKey; workoutId: string; sets: PerformedSet[]; topKg: number; volumeKg: number }[] {
  const target = exercise.trim().toLowerCase();
  const dateOf = new Map(workouts.map((w) => [w.id, w.date]));
  const byWorkout = new Map<string, ExerciseSet[]>();
  for (const s of sets) {
    if (s.exercise.trim().toLowerCase() !== target) continue;
    if (!dateOf.has(s.workoutId)) continue;
    const list = byWorkout.get(s.workoutId) ?? [];
    list.push(s);
    byWorkout.set(s.workoutId, list);
  }
  return [...byWorkout.entries()]
    .map(([workoutId, list]) => {
      const ordered = [...list].sort((a, b) => a.order - b.order);
      return {
        workoutId,
        date: dateOf.get(workoutId)!,
        sets: ordered.map((s) => ({ reps: s.reps, kg: s.kg })),
        topKg: Math.max(...ordered.map((s) => s.kg)),
        volumeKg: ordered.reduce((sum, s) => sum + s.kg * s.reps, 0),
      };
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

/**
 * Which exercises in a draft beat the existing record, so a new best can be
 * announced when the workout is saved.
 */
export function newRecordsIn(
  draft: { exercise: string; reps: number; kg: number }[],
  existingRecords: PersonalRecord[],
): string[] {
  const best = new Map(existingRecords.map((r) => [r.exercise.trim().toLowerCase(), r.score]));
  const beaten = new Map<string, number>();
  for (const s of draft) {
    if (s.kg <= 0 || s.reps <= 0) continue;
    const key = s.exercise.trim().toLowerCase();
    const score = s.kg * (1 + s.reps / 30);
    const previous = best.get(key);
    if (previous == null || score > previous) {
      const already = beaten.get(key);
      if (already == null || score > already) beaten.set(key, score);
    }
  }
  return [...beaten.keys()].map((key) => {
    const match = draft.find((d) => d.exercise.trim().toLowerCase() === key);
    return match ? match.exercise.trim() : key;
  });
}

/** Workouts per calendar week for the trailing n weeks, oldest first. */
export function weeklyWorkoutCounts(
  workouts: Workout[],
  weeks: number,
  now: Date = new Date(),
): { weekStart: DayKey; count: number }[] {
  const thisWeekStart = startOfWeek(dateKey(now));
  const out: { weekStart: DayKey; count: number }[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const start = addDays(thisWeekStart, -7 * i);
    out.push({ weekStart: start, count: workoutsBetween(workouts, start, addDays(start, 6)).length });
  }
  return out;
}

/** How much one tap should add for a count habit. */
export function habitStep(habit: Habit): number {
  if (habit.step != null && habit.step > 0) return habit.step;
  const target = habit.target ?? 1;
  if (target >= 5000) return 1000;
  if (target >= 500) return 100;
  if (target >= 50) return 10;
  if (target >= 20) return 5;
  return 1;
}

/** Completion for each day of a range, for calendars and week strips. */
export function completionByDay(
  habits: Habit[],
  logs: HabitLog[],
  days: DayKey[],
): Map<DayKey, number> {
  const index = logIndex(logs);
  const out = new Map<DayKey, number>();
  for (const d of days) out.set(d, dayCompletion(habits, index, d));
  return out;
}

/** Days on which a habit was completed, for a month grid. */
export function habitDoneSet(habit: Habit, logs: HabitLog[]): Set<DayKey> {
  const out = new Set<DayKey>();
  for (const l of logs) {
    if (l.habitId === habit.id && isHabitDone(habit, l)) out.add(l.date);
  }
  return out;
}

// --- Monthly comparison ----------------------------------------------------

export interface MonthSummary {
  /** First day of the month, 'YYYY-MM-01'. */
  month: DayKey;
  /** How many days of the month this summary covers. */
  days: number;
  workouts: number;
  sets: number;
  volumeKg: number;
  /** Change between the first and last weight recorded in the month. */
  weightChangeKg: number | null;
  /** 0–1, averaged over the days of the month that have passed. */
  habitCompletion: number;
  /** Days with at least one habit completed. */
  activeDays: number;
}

/**
 * Summarises a month, optionally only its first `throughDayOfMonth` days.
 * Comparing a part-finished month against a whole previous one reads as a
 * collapse on the 1st, so callers limit both months to the same span.
 */
export function monthSummary(
  data: {
    workouts: Workout[];
    sets: ExerciseSet[];
    weights: WeightEntry[];
    habits: Habit[];
    habitLogs: HabitLog[];
  },
  anyDayInMonth: DayKey,
  throughDayOfMonth?: number,
  now: Date = new Date(),
): MonthSummary {
  const month = `${anyDayInMonth.slice(0, 7)}-01`;
  const limit = throughDayOfMonth ?? 31;
  const inSpan = (d: DayKey) =>
    d.slice(0, 7) === month.slice(0, 7) && Number(d.slice(8, 10)) <= limit;

  const days = monthKeys(month).filter((d) => inSpan(d) && d <= dateKey(now));

  const workouts = data.workouts.filter((w) => inSpan(w.date));
  const workoutIds = new Set(workouts.map((w) => w.id));
  const sets = data.sets.filter((s) => workoutIds.has(s.workoutId));

  const weights = sortWeights(data.weights.filter((w) => inSpan(w.date)));
  const weightChangeKg =
    weights.length >= 2 ? weights[weights.length - 1].kg - weights[0].kg : null;

  const index = logIndex(data.habitLogs);
  const activeHabits = data.habits.filter((h) => !h.archived);
  let sum = 0;
  let activeDays = 0;
  for (const d of days) {
    const c = dayCompletion(activeHabits, index, d);
    sum += c;
    if (c > 0) activeDays++;
  }

  return {
    month,
    days: days.length,
    workouts: workouts.length,
    sets: sets.length,
    volumeKg: totalVolumeKg(sets),
    weightChangeKg,
    habitCompletion: days.length > 0 ? sum / days.length : 0,
    activeDays,
  };
}
