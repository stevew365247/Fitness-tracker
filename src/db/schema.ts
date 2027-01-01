// ---------------------------------------------------------------------------
// Data model. Weight is ALWAYS stored in kilograms; display unit is a setting.
// Dates that represent a calendar day are 'YYYY-MM-DD' in LOCAL time.
// Dates that represent an instant are full ISO strings.
// ---------------------------------------------------------------------------

export const DB_NAME = 'atlas';
export const DB_VERSION = 1;
export const SCHEMA_VERSION = 1;

export type Units = 'kg' | 'lb';
export type QuitKind = 'smoking' | 'alcohol';

export interface Settings {
  id: 'settings';
  units: Units;
  targetWeightKg: number | null;
  weeklyWorkoutGoal: number;
  createdAt: string;
  onboarded: boolean;
  lastBackupAt: string | null;
  lastBackupPromptAt: string | null;
}

export interface WeightEntry {
  id: string;
  /** 'YYYY-MM-DD' local */
  date: string;
  kg: number;
  note?: string;
  createdAt: string;
}

/** A completed stretch of abstinence, kept when the counter is reset. */
export interface QuitPeriod {
  from: string;
  to: string;
}

export interface QuitTracker {
  id: QuitKind;
  enabled: boolean;
  /** Start of the CURRENT streak. */
  quitAt: string;
  /** Optional money calculator, £ per day. */
  costPerDay: number | null;
  /** Smoking only — cigarettes per day before quitting. */
  cigsPerDay: number | null;
  history: QuitPeriod[];
  createdAt: string;
}

export interface Workout {
  id: string;
  /** 'YYYY-MM-DD' local */
  date: string;
  name: string;
  durationMin: number | null;
  notes?: string;
  createdAt: string;
}

export interface ExerciseSet {
  id: string;
  workoutId: string;
  exercise: string;
  /** Ordering within the workout. */
  order: number;
  reps: number;
  kg: number;
}

export interface TemplateExercise {
  name: string;
  sets: number;
  reps: number;
  kg: number | null;
}

export interface Template {
  id: string;
  name: string;
  exercises: TemplateExercise[];
  createdAt: string;
}

export type HabitType = 'check' | 'count';

export interface Habit {
  id: string;
  name: string;
  icon: string;
  type: HabitType;
  /** For 'count' habits — the daily goal. */
  target: number | null;
  unit: string | null;
  /**
   * For 'count' habits — how much one tap of + adds. Steps move in thousands,
   * glasses of water in ones. Null falls back to a sensible guess.
   */
  step?: number | null;
  order: number;
  archived: boolean;
  createdAt: string;
}

export interface HabitLog {
  /** `${habitId}|${date}` — makes writes idempotent. */
  id: string;
  habitId: string;
  date: string;
  /** 1 for a completed 'check' habit; the amount for a 'count' habit. */
  value: number;
}

export interface AchievementRecord {
  id: string;
  unlockedAt: string;
  seen: boolean;
}

export interface AtlasData {
  settings: Settings;
  weights: WeightEntry[];
  quits: QuitTracker[];
  workouts: Workout[];
  sets: ExerciseSet[];
  templates: Template[];
  habits: Habit[];
  habitLogs: HabitLog[];
  achievements: AchievementRecord[];
}

export const STORES = [
  'settings',
  'weights',
  'quits',
  'workouts',
  'sets',
  'templates',
  'habits',
  'habitLogs',
  'achievements',
] as const;

export type StoreName = (typeof STORES)[number];

export function defaultSettings(now = new Date()): Settings {
  return {
    id: 'settings',
    units: 'kg',
    targetWeightKg: null,
    weeklyWorkoutGoal: 4,
    createdAt: now.toISOString(),
    onboarded: false,
    lastBackupAt: null,
    lastBackupPromptAt: null,
  };
}
