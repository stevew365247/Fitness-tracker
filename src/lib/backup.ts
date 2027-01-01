import {
  SCHEMA_VERSION, defaultSettings,
  type AtlasData, type ExerciseSet, type Habit, type HabitLog,
  type QuitTracker, type Settings, type Template, type WeightEntry, type Workout,
} from '../db/schema';

export const BACKUP_APP = 'atlas-fitness';

export interface BackupFile {
  app: string;
  schemaVersion: number;
  exportedAt: string;
  data: AtlasData;
}

export function serialiseBackup(data: AtlasData, now = new Date()): string {
  const file: BackupFile = {
    app: BACKUP_APP,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    data,
  };
  return JSON.stringify(file, null, 2);
}

export function backupFilename(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `atlas-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

export interface ParseResult {
  ok: boolean;
  /** Present when ok. */
  data?: AtlasData;
  /** A human-readable reason when not ok. */
  error?: string;
  /** What the file contains, for the confirmation step. */
  summary?: {
    exportedAt: string | null;
    weights: number;
    workouts: number;
    sets: number;
    habits: number;
    habitLogs: number;
    templates: number;
    quits: number;
    achievements: number;
  };
}

// --- validation ------------------------------------------------------------

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const num = (v: unknown, fallback = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;
const bool = (v: unknown, fallback = false): boolean =>
  typeof v === 'boolean' ? v : fallback;
const nullableNum = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

/**
 * Parses a backup defensively. A file that is the right shape but has odd rows
 * is accepted with those rows dropped — a single bad record should not cost
 * someone their whole history.
 */
export function parseBackup(text: string): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'That file is not valid JSON. Choose a backup exported from this app.' };
  }

  if (!isObject(raw)) {
    return { ok: false, error: 'That file does not look like a backup.' };
  }
  if (str(raw.app) !== BACKUP_APP) {
    return { ok: false, error: 'That backup was made by a different app.' };
  }
  const version = num(raw.schemaVersion, -1);
  if (version < 1) {
    return { ok: false, error: 'That backup is missing its version and cannot be read.' };
  }
  if (version > SCHEMA_VERSION) {
    return {
      ok: false,
      error: 'That backup was made by a newer version of the app. Update the app, then restore it.',
    };
  }
  if (!isObject(raw.data)) {
    return { ok: false, error: 'That backup has no data in it.' };
  }

  const d = raw.data;

  const settings: Settings = {
    ...defaultSettings(),
    ...(isObject(d.settings)
      ? {
          units: d.settings.units === 'lb' ? ('lb' as const) : ('kg' as const),
          targetWeightKg: nullableNum(d.settings.targetWeightKg),
          weeklyWorkoutGoal: Math.max(1, Math.min(7, num(d.settings.weeklyWorkoutGoal, 4))),
          createdAt: str(d.settings.createdAt, new Date().toISOString()),
          onboarded: bool(d.settings.onboarded, true),
          lastBackupAt: typeof d.settings.lastBackupAt === 'string' ? d.settings.lastBackupAt : null,
          lastBackupPromptAt:
            typeof d.settings.lastBackupPromptAt === 'string' ? d.settings.lastBackupPromptAt : null,
        }
      : {}),
    id: 'settings',
  };

  const weights: WeightEntry[] = arr(d.weights)
    .filter(isObject)
    .filter((w) => DAY.test(str(w.date)) && num(w.kg, 0) > 0)
    .map((w) => ({
      id: str(w.id) || `w_${str(w.date)}`,
      date: str(w.date),
      kg: num(w.kg),
      note: typeof w.note === 'string' ? w.note : undefined,
      createdAt: str(w.createdAt, new Date().toISOString()),
    }));

  const quits: QuitTracker[] = arr(d.quits)
    .filter(isObject)
    .filter((q) => q.id === 'smoking' || q.id === 'alcohol')
    .map((q) => ({
      id: q.id as 'smoking' | 'alcohol',
      enabled: bool(q.enabled, true),
      quitAt: str(q.quitAt, new Date().toISOString()),
      costPerDay: nullableNum(q.costPerDay),
      cigsPerDay: nullableNum(q.cigsPerDay),
      history: arr(q.history)
        .filter(isObject)
        .filter((h) => typeof h.from === 'string' && typeof h.to === 'string')
        .map((h) => ({ from: str(h.from), to: str(h.to) })),
      createdAt: str(q.createdAt, new Date().toISOString()),
    }));

  const workouts: Workout[] = arr(d.workouts)
    .filter(isObject)
    .filter((w) => DAY.test(str(w.date)) && str(w.id) !== '')
    .map((w) => ({
      id: str(w.id),
      date: str(w.date),
      name: str(w.name, 'Workout'),
      durationMin: nullableNum(w.durationMin),
      notes: typeof w.notes === 'string' ? w.notes : undefined,
      createdAt: str(w.createdAt, new Date().toISOString()),
    }));

  const workoutIds = new Set(workouts.map((w) => w.id));
  const sets: ExerciseSet[] = arr(d.sets)
    .filter(isObject)
    // Drop sets whose workout is missing: they would be invisible but would
    // still count towards records.
    .filter((s) => workoutIds.has(str(s.workoutId)) && str(s.exercise).trim() !== '')
    .map((s, i) => ({
      id: str(s.id) || `s_${i}`,
      workoutId: str(s.workoutId),
      exercise: str(s.exercise).trim(),
      order: num(s.order, i),
      reps: Math.max(0, num(s.reps)),
      kg: Math.max(0, num(s.kg)),
    }));

  const templates: Template[] = arr(d.templates)
    .filter(isObject)
    .filter((t) => str(t.id) !== '')
    .map((t) => ({
      id: str(t.id),
      name: str(t.name, 'Template'),
      exercises: arr(t.exercises)
        .filter(isObject)
        .filter((e) => str(e.name).trim() !== '')
        .map((e) => ({
          name: str(e.name).trim(),
          sets: Math.max(1, num(e.sets, 3)),
          reps: Math.max(1, num(e.reps, 8)),
          kg: nullableNum(e.kg),
        })),
      createdAt: str(t.createdAt, new Date().toISOString()),
    }));

  const habits: Habit[] = arr(d.habits)
    .filter(isObject)
    .filter((h) => str(h.id) !== '' && str(h.name).trim() !== '')
    .map((h, i) => ({
      id: str(h.id),
      name: str(h.name).trim(),
      icon: str(h.icon, 'check-circle'),
      type: h.type === 'count' ? ('count' as const) : ('check' as const),
      target: nullableNum(h.target),
      unit: typeof h.unit === 'string' ? h.unit : null,
      step: nullableNum(h.step),
      order: num(h.order, i),
      archived: bool(h.archived, false),
      createdAt: str(h.createdAt, new Date().toISOString()),
    }));

  const habitIds = new Set(habits.map((h) => h.id));
  const habitLogs: HabitLog[] = arr(d.habitLogs)
    .filter(isObject)
    .filter((l) => habitIds.has(str(l.habitId)) && DAY.test(str(l.date)) && num(l.value, 0) > 0)
    .map((l) => ({
      id: `${str(l.habitId)}|${str(l.date)}`,
      habitId: str(l.habitId),
      date: str(l.date),
      value: num(l.value),
    }));

  const achievements = arr(d.achievements)
    .filter(isObject)
    .filter((a) => str(a.id) !== '')
    .map((a) => ({
      id: str(a.id),
      unlockedAt: str(a.unlockedAt, new Date().toISOString()),
      seen: bool(a.seen, true),
    }));

  const data: AtlasData = {
    settings, weights, quits, workouts, sets, templates, habits, habitLogs, achievements,
  };

  return {
    ok: true,
    data,
    summary: {
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : null,
      weights: weights.length,
      workouts: workouts.length,
      sets: sets.length,
      habits: habits.length,
      habitLogs: habitLogs.length,
      templates: templates.length,
      quits: quits.length,
      achievements: achievements.length,
    },
  };
}

/** Triggers a file download in the browser. */
export function downloadBackup(json: string, filename: string): void {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Revoke on the next tick so the download has definitely started.
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Whether to nudge about backing up. Deliberately quiet: nothing until there is
 * something worth losing, and never more than once a week.
 */
export function shouldPromptBackup(
  settings: Pick<Settings, 'createdAt' | 'lastBackupAt' | 'lastBackupPromptAt'>,
  counts: { weights: number; workouts: number; habitLogs: number },
  today: string,
): boolean {
  const days = (from: string) =>
    Math.floor(
      (new Date(`${today}T12:00:00`).getTime() - new Date(`${from.slice(0, 10)}T12:00:00`).getTime()) /
        86400000,
    );

  const entries = counts.weights + counts.workouts + counts.habitLogs;
  if (entries < 20) return false;
  if (settings.lastBackupPromptAt && days(settings.lastBackupPromptAt) < 7) return false;
  if (!settings.lastBackupAt) return days(settings.createdAt) >= 14;
  return days(settings.lastBackupAt) >= 30;
}
