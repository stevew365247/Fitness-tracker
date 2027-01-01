import { describe, expect, it } from 'vitest';
import {
  BACKUP_APP, backupFilename, parseBackup, serialiseBackup, shouldPromptBackup,
} from '../backup';
import { defaultSettings, type AtlasData } from '../../db/schema';

const sample: AtlasData = {
  settings: { ...defaultSettings(), units: 'lb', targetWeightKg: 82, weeklyWorkoutGoal: 5 },
  weights: [{ id: 'w1', date: '2026-03-01', kg: 90, createdAt: '2026-03-01T08:00:00.000Z' }],
  quits: [{
    id: 'smoking', enabled: true, quitAt: '2026-01-01T09:00:00.000Z',
    costPerDay: 14.5, cigsPerDay: 20,
    history: [{ from: '2025-01-01T00:00:00.000Z', to: '2025-06-01T00:00:00.000Z' }],
    createdAt: '2026-01-01T09:00:00.000Z',
  }],
  workouts: [{ id: 'wo1', date: '2026-03-02', name: 'Push', durationMin: 45, createdAt: '' }],
  sets: [{ id: 's1', workoutId: 'wo1', exercise: 'Bench Press', order: 0, reps: 8, kg: 80 }],
  templates: [{ id: 't1', name: 'Push', exercises: [{ name: 'Bench Press', sets: 3, reps: 8, kg: 80 }], createdAt: '' }],
  habits: [{
    id: 'h1', name: 'Water', icon: 'droplet', type: 'count', target: 8, unit: 'glasses',
    step: null, order: 0, archived: false, createdAt: '2026-01-01T00:00:00.000Z',
  }],
  habitLogs: [{ id: 'h1|2026-03-01', habitId: 'h1', date: '2026-03-01', value: 8 }],
  achievements: [{ id: 'weight_first', unlockedAt: '2026-03-01T08:00:00.000Z', seen: true }],
};

describe('round trip', () => {
  it('restores exactly what was exported', () => {
    const result = parseBackup(serialiseBackup(sample));
    expect(result.ok).toBe(true);
    expect(result.data).toEqual(sample);
  });

  it('summarises the contents for confirmation', () => {
    const result = parseBackup(serialiseBackup(sample));
    expect(result.summary).toMatchObject({
      weights: 1, workouts: 1, sets: 1, habits: 1, habitLogs: 1, templates: 1,
      quits: 1, achievements: 1,
    });
  });

  it('names the file by date', () => {
    expect(backupFilename(new Date(2026, 2, 9))).toBe('atlas-backup-2026-03-09.json');
  });
});

describe('rejects files it should not accept', () => {
  it('rejects text that is not JSON', () => {
    const r = parseBackup('not json at all');
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/not valid JSON/);
  });

  it('rejects JSON that is not a backup', () => {
    expect(parseBackup('[1,2,3]').ok).toBe(false);
    expect(parseBackup('{"hello":"world"}').error).toMatch(/different app|does not look/);
  });

  it('rejects a backup from another app', () => {
    const r = parseBackup(JSON.stringify({ app: 'other', schemaVersion: 1, data: {} }));
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/different app/);
  });

  it('refuses a backup from a newer version rather than mangling it', () => {
    const r = parseBackup(JSON.stringify({ app: BACKUP_APP, schemaVersion: 99, data: {} }));
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/newer version/);
  });

  it('rejects a backup with no data', () => {
    const r = parseBackup(JSON.stringify({ app: BACKUP_APP, schemaVersion: 1 }));
    expect(r.ok).toBe(false);
  });
});

describe('recovers from damaged records', () => {
  const damaged = (data: unknown) =>
    parseBackup(JSON.stringify({ app: BACKUP_APP, schemaVersion: 1, exportedAt: '', data }));

  it('drops weights with a bad date or no value, keeping the rest', () => {
    const r = damaged({
      weights: [
        { id: 'a', date: '2026-03-01', kg: 90 },
        { id: 'b', date: 'rubbish', kg: 90 },
        { id: 'c', date: '2026-03-02', kg: 0 },
        null,
      ],
    });
    expect(r.ok).toBe(true);
    expect(r.data!.weights).toHaveLength(1);
    expect(r.data!.weights[0].id).toBe('a');
  });

  it('drops sets whose workout is missing, so records stay honest', () => {
    const r = damaged({
      workouts: [{ id: 'wo1', date: '2026-03-02', name: 'Push' }],
      sets: [
        { id: 's1', workoutId: 'wo1', exercise: 'Bench', reps: 8, kg: 80 },
        { id: 's2', workoutId: 'missing', exercise: 'Ghost', reps: 1, kg: 500 },
      ],
    });
    expect(r.data!.sets).toHaveLength(1);
    expect(r.data!.sets[0].exercise).toBe('Bench');
  });

  it('drops habit logs whose habit is missing', () => {
    const r = damaged({
      habits: [{ id: 'h1', name: 'Water', type: 'count', target: 8 }],
      habitLogs: [
        { habitId: 'h1', date: '2026-03-01', value: 8 },
        { habitId: 'gone', date: '2026-03-01', value: 1 },
      ],
    });
    expect(r.data!.habitLogs).toHaveLength(1);
    expect(r.data!.habitLogs[0].id).toBe('h1|2026-03-01');
  });

  it('falls back to sane settings when they are missing or wrong', () => {
    const r = damaged({ settings: { units: 'stones', weeklyWorkoutGoal: 99 } });
    expect(r.data!.settings.units).toBe('kg');
    expect(r.data!.settings.weeklyWorkoutGoal).toBe(7);
    expect(r.data!.settings.id).toBe('settings');
  });

  it('ignores quit trackers that are not smoking or alcohol', () => {
    const r = damaged({ quits: [{ id: 'gambling', quitAt: '2026-01-01T00:00:00.000Z' }] });
    expect(r.data!.quits).toHaveLength(0);
  });

  it('accepts a completely empty backup', () => {
    const r = damaged({});
    expect(r.ok).toBe(true);
    expect(r.data!.weights).toEqual([]);
    expect(r.data!.settings.units).toBe('kg');
  });
});

describe('backup reminder', () => {
  const base = { createdAt: '2026-01-01T00:00:00.000Z', lastBackupAt: null, lastBackupPromptAt: null };
  const plenty = { weights: 30, workouts: 20, habitLogs: 200 };

  it('stays quiet until there is something worth losing', () => {
    expect(shouldPromptBackup(base, { weights: 2, workouts: 1, habitLogs: 3 }, '2026-06-01')).toBe(false);
  });

  it('stays quiet for the first fortnight', () => {
    expect(shouldPromptBackup(base, plenty, '2026-01-10')).toBe(false);
    expect(shouldPromptBackup(base, plenty, '2026-01-15')).toBe(true);
  });

  it('stays quiet for a month after a backup', () => {
    const s = { ...base, lastBackupAt: '2026-05-01T00:00:00.000Z' };
    expect(shouldPromptBackup(s, plenty, '2026-05-20')).toBe(false);
    expect(shouldPromptBackup(s, plenty, '2026-06-01')).toBe(true);
  });

  it('does not nag again within a week of being dismissed', () => {
    const s = { ...base, lastBackupPromptAt: '2026-06-01T00:00:00.000Z' };
    expect(shouldPromptBackup(s, plenty, '2026-06-04')).toBe(false);
    expect(shouldPromptBackup(s, plenty, '2026-06-09')).toBe(true);
  });
});
