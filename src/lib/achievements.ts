import type { AtlasData } from '../db/schema';
import type { IconName } from '../components/ui/Icon';
import { addDays, dateKey, startOfWeek, weekKeys } from './date';
import {
  bestHabitStreak, isHabitDone, logIndex, logKey, personalRecords,
  quitStats, weightStats, workoutsBetween,
} from './stats';

export interface AchievementDef {
  id: string;
  title: string;
  detail: string;
  icon: IconName;
  group: 'Weight' | 'Gym' | 'Smoke-free' | 'Alcohol-free' | 'Habits';
  /** Unlocked when this returns true. */
  test: (d: AtlasData, now: Date) => boolean;
  /** 0–1 progress towards unlocking, for the locked state. */
  progress?: (d: AtlasData, now: Date) => number;
}

const ratio = (a: number, b: number) => (b <= 0 ? 0 : Math.max(0, Math.min(1, a / b)));

function quitDays(d: AtlasData, kind: 'smoking' | 'alcohol', now: Date): number {
  const t = d.quits.find((q) => q.id === kind);
  if (!t || !t.enabled) return -1;
  return quitStats(t, now).days;
}

function quitAchievements(
  kind: 'smoking' | 'alcohol',
  group: AchievementDef['group'],
  days: number,
  title: string,
): AchievementDef {
  return {
    id: `${kind}_${days}`,
    title,
    detail: `${days} consecutive days`,
    icon: kind === 'smoking' ? 'smoke' : 'glass',
    group,
    test: (d, now) => quitDays(d, kind, now) >= days,
    progress: (d, now) => ratio(Math.max(0, quitDays(d, kind, now)), days),
  };
}

function workoutCount(d: AtlasData): number {
  return d.workouts.length;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // --- Weight --------------------------------------------------------------
  {
    id: 'weight_first',
    title: 'Baseline set',
    detail: 'Recorded your first weight',
    icon: 'scale',
    group: 'Weight',
    test: (d) => d.weights.length >= 1,
  },
  {
    id: 'weight_10',
    title: 'Ten weigh-ins',
    detail: 'Recorded ten weights',
    icon: 'scale',
    group: 'Weight',
    test: (d) => d.weights.length >= 10,
    progress: (d) => ratio(d.weights.length, 10),
  },
  {
    id: 'weight_30',
    title: 'Thirty weigh-ins',
    detail: 'Recorded thirty weights',
    icon: 'scale',
    group: 'Weight',
    test: (d) => d.weights.length >= 30,
    progress: (d) => ratio(d.weights.length, 30),
  },
  {
    id: 'weight_move_5',
    title: 'Five kilos moved',
    detail: 'Five kilograms towards your target',
    icon: 'arrow-down',
    group: 'Weight',
    test: (d) => movedTowardsTarget(d) >= 5,
    progress: (d) => ratio(movedTowardsTarget(d), 5),
  },
  {
    id: 'weight_move_10',
    title: 'Ten kilos moved',
    detail: 'Ten kilograms towards your target',
    icon: 'arrow-down',
    group: 'Weight',
    test: (d) => movedTowardsTarget(d) >= 10,
    progress: (d) => ratio(movedTowardsTarget(d), 10),
  },
  {
    id: 'weight_target',
    title: 'Target reached',
    detail: 'Hit the weight you set out for',
    icon: 'target',
    group: 'Weight',
    test: (d) => (weightStats(d.weights, d.settings).progress ?? 0) >= 1,
    progress: (d) => weightStats(d.weights, d.settings).progress ?? 0,
  },

  // --- Gym -----------------------------------------------------------------
  {
    id: 'gym_first',
    title: 'First session',
    detail: 'Logged your first workout',
    icon: 'dumbbell',
    group: 'Gym',
    test: (d) => workoutCount(d) >= 1,
  },
  {
    id: 'gym_10',
    title: 'Ten workouts',
    detail: 'Ten sessions in the book',
    icon: 'dumbbell',
    group: 'Gym',
    test: (d) => workoutCount(d) >= 10,
    progress: (d) => ratio(workoutCount(d), 10),
  },
  {
    id: 'gym_25',
    title: 'Twenty-five workouts',
    detail: 'Twenty-five sessions in the book',
    icon: 'dumbbell',
    group: 'Gym',
    test: (d) => workoutCount(d) >= 25,
    progress: (d) => ratio(workoutCount(d), 25),
  },
  {
    id: 'gym_50',
    title: 'Fifty workouts',
    detail: 'Fifty sessions in the book',
    icon: 'dumbbell',
    group: 'Gym',
    test: (d) => workoutCount(d) >= 50,
    progress: (d) => ratio(workoutCount(d), 50),
  },
  {
    id: 'gym_100',
    title: 'One hundred workouts',
    detail: 'A hundred sessions in the book',
    icon: 'trophy',
    group: 'Gym',
    test: (d) => workoutCount(d) >= 100,
    progress: (d) => ratio(workoutCount(d), 100),
  },
  {
    id: 'gym_month',
    title: 'A consistent month',
    detail: 'Four straight weeks at your weekly goal',
    icon: 'calendar',
    group: 'Gym',
    test: (d, now) => consecutiveGoalWeeks(d, now) >= 4,
    progress: (d, now) => ratio(consecutiveGoalWeeks(d, now), 4),
  },
  {
    id: 'pr_first',
    title: 'First record',
    detail: 'Set a personal record',
    icon: 'trophy',
    group: 'Gym',
    test: (d) => personalRecords(d.sets, d.workouts).length >= 1,
  },
  {
    id: 'pr_10',
    title: 'Ten records',
    detail: 'Personal records across ten exercises',
    icon: 'trophy',
    group: 'Gym',
    test: (d) => personalRecords(d.sets, d.workouts).length >= 10,
    progress: (d) => ratio(personalRecords(d.sets, d.workouts).length, 10),
  },

  // --- Smoke-free ----------------------------------------------------------
  quitAchievements('smoking', 'Smoke-free', 1, 'First day clear'),
  quitAchievements('smoking', 'Smoke-free', 7, 'One week smoke-free'),
  quitAchievements('smoking', 'Smoke-free', 30, 'One month smoke-free'),
  quitAchievements('smoking', 'Smoke-free', 90, 'Three months smoke-free'),
  quitAchievements('smoking', 'Smoke-free', 180, 'Six months smoke-free'),
  quitAchievements('smoking', 'Smoke-free', 365, 'One year smoke-free'),

  // --- Alcohol-free --------------------------------------------------------
  quitAchievements('alcohol', 'Alcohol-free', 1, 'First day dry'),
  quitAchievements('alcohol', 'Alcohol-free', 7, 'One week alcohol-free'),
  quitAchievements('alcohol', 'Alcohol-free', 30, 'One month alcohol-free'),
  quitAchievements('alcohol', 'Alcohol-free', 90, 'Three months alcohol-free'),
  quitAchievements('alcohol', 'Alcohol-free', 180, 'Six months alcohol-free'),
  quitAchievements('alcohol', 'Alcohol-free', 365, 'One year alcohol-free'),

  // --- Habits --------------------------------------------------------------
  {
    id: 'habit_streak_7',
    title: 'Seven-day streak',
    detail: 'A habit held for a week',
    icon: 'flame',
    group: 'Habits',
    test: (d) => longestHabitStreak(d) >= 7,
    progress: (d) => ratio(longestHabitStreak(d), 7),
  },
  {
    id: 'habit_streak_30',
    title: 'Thirty-day streak',
    detail: 'A habit held for a month',
    icon: 'flame',
    group: 'Habits',
    test: (d) => longestHabitStreak(d) >= 30,
    progress: (d) => ratio(longestHabitStreak(d), 30),
  },
  {
    id: 'habit_streak_100',
    title: 'One hundred days',
    detail: 'A habit held for a hundred days',
    icon: 'trophy',
    group: 'Habits',
    test: (d) => longestHabitStreak(d) >= 100,
    progress: (d) => ratio(longestHabitStreak(d), 100),
  },
  {
    id: 'habit_perfect_week',
    title: 'A perfect week',
    detail: 'Every habit, every day, for seven days',
    icon: 'check-circle',
    group: 'Habits',
    test: (d, now) => hasPerfectWeek(d, now),
  },
];

// --- helpers ---------------------------------------------------------------

/** Kilograms moved in the direction of the target (0 when there is no target). */
function movedTowardsTarget(d: AtlasData): number {
  const s = weightStats(d.weights, d.settings);
  if (!s.start || !s.current || s.direction === 'none') return 0;
  const delta = s.current.kg - s.start.kg;
  return s.direction === 'loss' ? Math.max(0, -delta) : Math.max(0, delta);
}

function consecutiveGoalWeeks(d: AtlasData, now: Date): number {
  const goal = d.settings.weeklyWorkoutGoal;
  if (goal <= 0) return 0;
  let weeks = 0;
  // Start from last week: the current week may still be in progress.
  let start = addDays(startOfWeek(dateKey(now)), -7);
  for (let i = 0; i < 52; i++) {
    const count = workoutsBetween(d.workouts, start, addDays(start, 6)).length;
    if (count >= goal) {
      weeks++;
      start = addDays(start, -7);
    } else break;
  }
  // The current week counts too if it has already met the goal.
  const thisWeek = workoutsBetween(
    d.workouts,
    startOfWeek(dateKey(now)),
    addDays(startOfWeek(dateKey(now)), 6),
  ).length;
  return thisWeek >= goal ? weeks + 1 : weeks;
}

function longestHabitStreak(d: AtlasData): number {
  return d.habits.reduce((best, h) => Math.max(best, bestHabitStreak(h, d.habitLogs)), 0);
}

function hasPerfectWeek(d: AtlasData, now: Date): boolean {
  const active = d.habits.filter((h) => !h.archived);
  if (active.length === 0) return false;
  const index = logIndex(d.habitLogs);
  // Check the last 8 weeks for any fully complete Mon–Sun.
  for (let w = 0; w < 8; w++) {
    const anchor = addDays(dateKey(now), -7 * w);
    const days = weekKeys(anchor);
    if (days[6] > dateKey(now)) continue;
    const eligible = active.filter((h) => h.createdAt.slice(0, 10) <= days[0]);
    if (eligible.length === 0) continue;
    const perfect = days.every((day) =>
      eligible.every((h) => isHabitDone(h, index.get(logKey(h.id, day)))),
    );
    if (perfect) return true;
  }
  return false;
}

export function evaluateAchievements(d: AtlasData, now: Date = new Date()): string[] {
  return ACHIEVEMENTS.filter((a) => {
    try {
      return a.test(d, now);
    } catch {
      return false;
    }
  }).map((a) => a.id);
}

export function achievementById(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}
