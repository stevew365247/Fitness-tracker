import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  DB_NAME,
  DB_VERSION,
  defaultSettings,
  type AchievementRecord,
  type AtlasData,
  type ExerciseSet,
  type Habit,
  type HabitLog,
  type QuitTracker,
  type Settings,
  type Template,
  type WeightEntry,
  type Workout,
} from './schema';

interface AtlasDB extends DBSchema {
  settings: { key: string; value: Settings };
  weights: { key: string; value: WeightEntry; indexes: { date: string } };
  quits: { key: string; value: QuitTracker };
  workouts: { key: string; value: Workout; indexes: { date: string } };
  sets: { key: string; value: ExerciseSet; indexes: { workoutId: string } };
  templates: { key: string; value: Template };
  habits: { key: string; value: Habit };
  habitLogs: {
    key: string;
    value: HabitLog;
    indexes: { date: string; habitId: string };
  };
  achievements: { key: string; value: AchievementRecord };
}

let dbPromise: Promise<IDBPDatabase<AtlasDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<AtlasDB>> {
  if (!dbPromise) {
    dbPromise = openDB<AtlasDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('weights')) {
          db.createObjectStore('weights', { keyPath: 'id' }).createIndex('date', 'date');
        }
        if (!db.objectStoreNames.contains('quits')) {
          db.createObjectStore('quits', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('workouts')) {
          db.createObjectStore('workouts', { keyPath: 'id' }).createIndex('date', 'date');
        }
        if (!db.objectStoreNames.contains('sets')) {
          db.createObjectStore('sets', { keyPath: 'id' }).createIndex('workoutId', 'workoutId');
        }
        if (!db.objectStoreNames.contains('templates')) {
          db.createObjectStore('templates', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('habits')) {
          db.createObjectStore('habits', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('habitLogs')) {
          const s = db.createObjectStore('habitLogs', { keyPath: 'id' });
          s.createIndex('date', 'date');
          s.createIndex('habitId', 'habitId');
        }
        if (!db.objectStoreNames.contains('achievements')) {
          db.createObjectStore('achievements', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

/** Ask Android to keep this data even under storage pressure. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* not supported — non-fatal */
  }
  return false;
}

export async function loadAll(): Promise<AtlasData> {
  const db = await getDB();
  const [settings, weights, quits, workouts, sets, templates, habits, habitLogs, achievements] =
    await Promise.all([
      db.get('settings', 'settings'),
      db.getAll('weights'),
      db.getAll('quits'),
      db.getAll('workouts'),
      db.getAll('sets'),
      db.getAll('templates'),
      db.getAll('habits'),
      db.getAll('habitLogs'),
      db.getAll('achievements'),
    ]);

  let resolvedSettings = settings;
  if (!resolvedSettings) {
    resolvedSettings = defaultSettings();
    await db.put('settings', resolvedSettings);
  }

  return {
    settings: resolvedSettings,
    weights,
    quits,
    workouts,
    sets,
    templates,
    habits,
    habitLogs,
    achievements,
  };
}

export async function put<T>(store: keyof AtlasDB, value: T): Promise<void> {
  const db = await getDB();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await db.put(store as any, value as any);
}

export async function putMany<T>(store: keyof AtlasDB, values: T[]): Promise<void> {
  if (values.length === 0) return;
  const db = await getDB();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tx = db.transaction(store as any, 'readwrite');
  await Promise.all([...values.map((v) => tx.store.put(v as any)), tx.done]);
}

export async function del(store: keyof AtlasDB, key: string): Promise<void> {
  const db = await getDB();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await db.delete(store as any, key);
}

export async function delMany(store: keyof AtlasDB, keys: string[]): Promise<void> {
  if (keys.length === 0) return;
  const db = await getDB();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tx = db.transaction(store as any, 'readwrite');
  await Promise.all([...keys.map((k) => tx.store.delete(k)), tx.done]);
}

/** Wipe every store. Used by restore-from-backup and "erase all data". */
export async function clearAll(): Promise<void> {
  const db = await getDB();
  const names = Array.from(db.objectStoreNames);
  const tx = db.transaction(names as any, 'readwrite');
  await Promise.all([...names.map((n) => tx.objectStore(n as any).clear()), tx.done]);
}
