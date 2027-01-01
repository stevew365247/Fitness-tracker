import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react';
import * as idb from '../db/db';
import {
  defaultSettings,
  type AchievementRecord, type AtlasData, type ExerciseSet, type Habit,
  type HabitLog, type QuitKind, type QuitTracker, type Settings,
  type Template, type WeightEntry, type Workout,
} from '../db/schema';
import { evaluateAchievements } from '../lib/achievements';
import { logKey } from '../lib/stats';
import type { DayKey } from '../lib/date';

export const uid = (prefix: string): string =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const EMPTY: AtlasData = {
  settings: defaultSettings(),
  weights: [], quits: [], workouts: [], sets: [],
  templates: [], habits: [], habitLogs: [], achievements: [],
};

export interface NewWorkout {
  date: DayKey;
  name: string;
  durationMin: number | null;
  notes?: string;
  sets: { exercise: string; reps: number; kg: number }[];
}

interface Store {
  ready: boolean;
  persisted: boolean;
  data: AtlasData;
  /** Achievements unlocked by the most recent action, for celebration. */
  justUnlocked: string[];
  clearJustUnlocked: () => void;

  setSettings: (patch: Partial<Omit<Settings, 'id'>>) => Promise<void>;

  saveWeight: (date: DayKey, kg: number, note?: string) => Promise<'created' | 'updated'>;
  updateWeight: (id: string, patch: Partial<Pick<WeightEntry, 'date' | 'kg' | 'note'>>) => Promise<void>;
  deleteWeight: (id: string) => Promise<WeightEntry | null>;
  restoreWeight: (entry: WeightEntry) => Promise<void>;

  saveQuit: (kind: QuitKind, patch: Partial<Omit<QuitTracker, 'id'>>) => Promise<void>;
  resetQuit: (kind: QuitKind, newQuitAt: string, keepHistory: boolean) => Promise<void>;
  disableQuit: (kind: QuitKind) => Promise<void>;

  addWorkout: (w: NewWorkout) => Promise<string>;
  updateWorkout: (id: string, w: NewWorkout) => Promise<void>;
  deleteWorkout: (id: string) => Promise<{ workout: Workout; sets: ExerciseSet[] } | null>;
  restoreWorkout: (payload: { workout: Workout; sets: ExerciseSet[] }) => Promise<void>;

  saveTemplate: (t: Omit<Template, 'id' | 'createdAt'> & { id?: string }) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;

  addHabit: (h: Omit<Habit, 'id' | 'createdAt' | 'order' | 'archived'>) => Promise<void>;
  updateHabit: (id: string, patch: Partial<Habit>) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
  reorderHabits: (ids: string[]) => Promise<void>;
  setHabitValue: (habitId: string, date: DayKey, value: number) => Promise<void>;

  replaceAll: (data: AtlasData) => Promise<void>;
  eraseAll: () => Promise<void>;
}

/**
 * Persists a record for every achievement whose condition is met but which has
 * no record yet, and returns the data with those records folded in.
 */
async function reconcile(data: AtlasData): Promise<AtlasData> {
  const already = new Set(data.achievements.map((a) => a.id));
  const unlocked = evaluateAchievements(data).filter((id) => !already.has(id));
  if (unlocked.length === 0) return data;

  const now = new Date().toISOString();
  const records: AchievementRecord[] = unlocked.map((id) => ({
    id, unlockedAt: now, seen: false,
  }));
  await idb.putMany('achievements', records);
  return { ...data, achievements: [...data.achievements, ...records] };
}

const StoreContext = createContext<Store | null>(null);

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AtlasData>(EMPTY);
  const [ready, setReady] = useState(false);
  const [persisted, setPersisted] = useState(false);
  const [justUnlocked, setJustUnlocked] = useState<string[]>([]);
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [loaded, didPersist] = await Promise.all([idb.loadAll(), idb.requestPersistence()]);
      if (cancelled) return;
      // Reconcile on load as well as on change: data can arrive without passing
      // through a mutation (a restored backup, or a version that added new
      // achievements), and those would otherwise stay locked for ever.
      const reconciled = await reconcile(loaded);
      if (cancelled) return;
      setData(reconciled);
      setPersisted(didPersist);
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /**
   * Apply a change to in-memory state, then re-check achievements and persist
   * any that are newly unlocked. IndexedDB writes happen in the action itself.
   */
  const commit = useCallback(async (next: AtlasData) => {
    const before = new Set(next.achievements.map((a) => a.id));
    const final = await reconcile(next);
    const unlocked = final.achievements.filter((a) => !before.has(a.id)).map((a) => a.id);
    if (unlocked.length > 0) setJustUnlocked(unlocked);
    setData(final);
    dataRef.current = final;
  }, []);

  const clearJustUnlocked = useCallback(() => setJustUnlocked([]), []);

  // --- Settings ------------------------------------------------------------
  const setSettings = useCallback<Store['setSettings']>(
    async (patch) => {
      const next = { ...dataRef.current.settings, ...patch };
      await idb.put('settings', next);
      await commit({ ...dataRef.current, settings: next });
    },
    [commit],
  );

  // --- Weight --------------------------------------------------------------
  const saveWeight = useCallback<Store['saveWeight']>(
    async (date, kg, note) => {
      const existing = dataRef.current.weights.find((w) => w.date === date);
      const entry: WeightEntry = existing
        ? { ...existing, kg, note }
        : { id: uid('w'), date, kg, note, createdAt: new Date().toISOString() };
      await idb.put('weights', entry);
      const weights = existing
        ? dataRef.current.weights.map((w) => (w.id === entry.id ? entry : w))
        : [...dataRef.current.weights, entry];
      await commit({ ...dataRef.current, weights });
      return existing ? 'updated' : 'created';
    },
    [commit],
  );

  const updateWeight = useCallback<Store['updateWeight']>(
    async (id, patch) => {
      const existing = dataRef.current.weights.find((w) => w.id === id);
      if (!existing) return;
      // Moving an entry onto a date that already has one replaces that entry.
      const collision =
        patch.date && patch.date !== existing.date
          ? dataRef.current.weights.find((w) => w.date === patch.date && w.id !== id)
          : undefined;
      const entry = { ...existing, ...patch };
      await idb.put('weights', entry);
      if (collision) await idb.del('weights', collision.id);
      const weights = dataRef.current.weights
        .filter((w) => w.id !== collision?.id)
        .map((w) => (w.id === id ? entry : w));
      await commit({ ...dataRef.current, weights });
    },
    [commit],
  );

  const deleteWeight = useCallback<Store['deleteWeight']>(
    async (id) => {
      const entry = dataRef.current.weights.find((w) => w.id === id) ?? null;
      if (!entry) return null;
      await idb.del('weights', id);
      await commit({
        ...dataRef.current,
        weights: dataRef.current.weights.filter((w) => w.id !== id),
      });
      return entry;
    },
    [commit],
  );

  const restoreWeight = useCallback<Store['restoreWeight']>(
    async (entry) => {
      await idb.put('weights', entry);
      await commit({ ...dataRef.current, weights: [...dataRef.current.weights, entry] });
    },
    [commit],
  );

  // --- Quit trackers -------------------------------------------------------
  const saveQuit = useCallback<Store['saveQuit']>(
    async (kind, patch) => {
      const existing = dataRef.current.quits.find((q) => q.id === kind);
      const next: QuitTracker = existing
        ? { ...existing, ...patch }
        : {
            id: kind, enabled: true, quitAt: new Date().toISOString(),
            costPerDay: null, cigsPerDay: null, history: [],
            createdAt: new Date().toISOString(), ...patch,
          };
      await idb.put('quits', next);
      const quits = existing
        ? dataRef.current.quits.map((q) => (q.id === kind ? next : q))
        : [...dataRef.current.quits, next];
      await commit({ ...dataRef.current, quits });
    },
    [commit],
  );

  const resetQuit = useCallback<Store['resetQuit']>(
    async (kind, newQuitAt, keepHistory) => {
      const existing = dataRef.current.quits.find((q) => q.id === kind);
      if (!existing) return;
      const history = keepHistory
        ? [...existing.history, { from: existing.quitAt, to: new Date().toISOString() }]
        : existing.history;
      const next: QuitTracker = { ...existing, quitAt: newQuitAt, history };
      await idb.put('quits', next);
      await commit({
        ...dataRef.current,
        quits: dataRef.current.quits.map((q) => (q.id === kind ? next : q)),
      });
    },
    [commit],
  );

  const disableQuit = useCallback<Store['disableQuit']>(
    async (kind) => {
      const existing = dataRef.current.quits.find((q) => q.id === kind);
      if (!existing) return;
      const next = { ...existing, enabled: false };
      await idb.put('quits', next);
      await commit({
        ...dataRef.current,
        quits: dataRef.current.quits.map((q) => (q.id === kind ? next : q)),
      });
    },
    [commit],
  );

  // --- Workouts ------------------------------------------------------------
  const writeWorkout = useCallback(
    async (workout: Workout, draft: NewWorkout, replacingId?: string) => {
      const sets: ExerciseSet[] = draft.sets.map((s, i) => ({
        id: uid('s'), workoutId: workout.id, exercise: s.exercise.trim(),
        order: i, reps: s.reps, kg: s.kg,
      }));
      const oldSetIds = replacingId
        ? dataRef.current.sets.filter((s) => s.workoutId === replacingId).map((s) => s.id)
        : [];
      await idb.delMany('sets', oldSetIds);
      await idb.put('workouts', workout);
      await idb.putMany('sets', sets);

      const workouts = replacingId
        ? dataRef.current.workouts.map((w) => (w.id === replacingId ? workout : w))
        : [...dataRef.current.workouts, workout];
      const keptSets = dataRef.current.sets.filter((s) => s.workoutId !== replacingId);
      await commit({ ...dataRef.current, workouts, sets: [...keptSets, ...sets] });
    },
    [commit],
  );

  const addWorkout = useCallback<Store['addWorkout']>(
    async (draft) => {
      const workout: Workout = {
        id: uid('wo'), date: draft.date, name: draft.name.trim() || 'Workout',
        durationMin: draft.durationMin, notes: draft.notes,
        createdAt: new Date().toISOString(),
      };
      await writeWorkout(workout, draft);
      return workout.id;
    },
    [writeWorkout],
  );

  const updateWorkout = useCallback<Store['updateWorkout']>(
    async (id, draft) => {
      const existing = dataRef.current.workouts.find((w) => w.id === id);
      if (!existing) return;
      const workout: Workout = {
        ...existing, date: draft.date, name: draft.name.trim() || 'Workout',
        durationMin: draft.durationMin, notes: draft.notes,
      };
      await writeWorkout(workout, draft, id);
    },
    [writeWorkout],
  );

  const deleteWorkout = useCallback<Store['deleteWorkout']>(
    async (id) => {
      const workout = dataRef.current.workouts.find((w) => w.id === id);
      if (!workout) return null;
      const sets = dataRef.current.sets.filter((s) => s.workoutId === id);
      await idb.del('workouts', id);
      await idb.delMany('sets', sets.map((s) => s.id));
      await commit({
        ...dataRef.current,
        workouts: dataRef.current.workouts.filter((w) => w.id !== id),
        sets: dataRef.current.sets.filter((s) => s.workoutId !== id),
      });
      return { workout, sets };
    },
    [commit],
  );

  const restoreWorkout = useCallback<Store['restoreWorkout']>(
    async ({ workout, sets }) => {
      await idb.put('workouts', workout);
      await idb.putMany('sets', sets);
      await commit({
        ...dataRef.current,
        workouts: [...dataRef.current.workouts, workout],
        sets: [...dataRef.current.sets, ...sets],
      });
    },
    [commit],
  );

  // --- Templates -----------------------------------------------------------
  const saveTemplate = useCallback<Store['saveTemplate']>(
    async (t) => {
      const existing = t.id ? dataRef.current.templates.find((x) => x.id === t.id) : undefined;
      const next: Template = existing
        ? { ...existing, name: t.name, exercises: t.exercises }
        : { id: uid('t'), name: t.name, exercises: t.exercises, createdAt: new Date().toISOString() };
      await idb.put('templates', next);
      const templates = existing
        ? dataRef.current.templates.map((x) => (x.id === next.id ? next : x))
        : [...dataRef.current.templates, next];
      await commit({ ...dataRef.current, templates });
    },
    [commit],
  );

  const deleteTemplate = useCallback<Store['deleteTemplate']>(
    async (id) => {
      await idb.del('templates', id);
      await commit({
        ...dataRef.current,
        templates: dataRef.current.templates.filter((t) => t.id !== id),
      });
    },
    [commit],
  );

  // --- Habits --------------------------------------------------------------
  const addHabit = useCallback<Store['addHabit']>(
    async (h) => {
      const order = dataRef.current.habits.reduce((m, x) => Math.max(m, x.order), -1) + 1;
      const habit: Habit = {
        ...h, id: uid('h'), order, archived: false,
        createdAt: new Date().toISOString(),
      };
      await idb.put('habits', habit);
      await commit({ ...dataRef.current, habits: [...dataRef.current.habits, habit] });
    },
    [commit],
  );

  const updateHabit = useCallback<Store['updateHabit']>(
    async (id, patch) => {
      const existing = dataRef.current.habits.find((h) => h.id === id);
      if (!existing) return;
      const next = { ...existing, ...patch, id: existing.id };
      await idb.put('habits', next);
      await commit({
        ...dataRef.current,
        habits: dataRef.current.habits.map((h) => (h.id === id ? next : h)),
      });
    },
    [commit],
  );

  const deleteHabit = useCallback<Store['deleteHabit']>(
    async (id) => {
      const logIds = dataRef.current.habitLogs.filter((l) => l.habitId === id).map((l) => l.id);
      await idb.del('habits', id);
      await idb.delMany('habitLogs', logIds);
      await commit({
        ...dataRef.current,
        habits: dataRef.current.habits.filter((h) => h.id !== id),
        habitLogs: dataRef.current.habitLogs.filter((l) => l.habitId !== id),
      });
    },
    [commit],
  );

  const reorderHabits = useCallback<Store['reorderHabits']>(
    async (ids) => {
      const map = new Map(ids.map((id, i) => [id, i]));
      const habits = dataRef.current.habits.map((h) =>
        map.has(h.id) ? { ...h, order: map.get(h.id)! } : h,
      );
      await idb.putMany('habits', habits);
      await commit({ ...dataRef.current, habits });
    },
    [commit],
  );

  const setHabitValue = useCallback<Store['setHabitValue']>(
    async (habitId, date, value) => {
      const id = logKey(habitId, date);
      const rest = dataRef.current.habitLogs.filter((l) => l.id !== id);
      if (value <= 0) {
        await idb.del('habitLogs', id);
        await commit({ ...dataRef.current, habitLogs: rest });
        return;
      }
      const log: HabitLog = { id, habitId, date, value };
      await idb.put('habitLogs', log);
      await commit({ ...dataRef.current, habitLogs: [...rest, log] });
    },
    [commit],
  );

  // --- Whole-database operations -------------------------------------------
  const replaceAll = useCallback<Store['replaceAll']>(
    async (raw) => {
      // A restored backup may predate achievements it has clearly earned.
      const incoming = raw;
      await idb.clearAll();
      await idb.put('settings', incoming.settings);
      await Promise.all([
        idb.putMany('weights', incoming.weights),
        idb.putMany('quits', incoming.quits),
        idb.putMany('workouts', incoming.workouts),
        idb.putMany('sets', incoming.sets),
        idb.putMany('templates', incoming.templates),
        idb.putMany('habits', incoming.habits),
        idb.putMany('habitLogs', incoming.habitLogs),
        idb.putMany('achievements', incoming.achievements),
      ]);
      const reconciled = await reconcile(incoming);
      setData(reconciled);
      dataRef.current = reconciled;
      setJustUnlocked([]);
    },
    [],
  );

  const eraseAll = useCallback<Store['eraseAll']>(async () => {
    await idb.clearAll();
    const fresh: AtlasData = { ...EMPTY, settings: { ...defaultSettings(), onboarded: true } };
    await idb.put('settings', fresh.settings);
    setData(fresh);
    dataRef.current = fresh;
    setJustUnlocked([]);
  }, []);

  const value = useMemo<Store>(
    () => ({
      ready, persisted, data, justUnlocked, clearJustUnlocked,
      setSettings, saveWeight, updateWeight, deleteWeight, restoreWeight,
      saveQuit, resetQuit, disableQuit,
      addWorkout, updateWorkout, deleteWorkout, restoreWorkout,
      saveTemplate, deleteTemplate,
      addHabit, updateHabit, deleteHabit, reorderHabits, setHabitValue,
      replaceAll, eraseAll,
    }),
    [
      ready, persisted, data, justUnlocked, clearJustUnlocked,
      setSettings, saveWeight, updateWeight, deleteWeight, restoreWeight,
      saveQuit, resetQuit, disableQuit,
      addWorkout, updateWorkout, deleteWorkout, restoreWorkout,
      saveTemplate, deleteTemplate,
      addHabit, updateHabit, deleteHabit, reorderHabits, setHabitValue,
      replaceAll, eraseAll,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
