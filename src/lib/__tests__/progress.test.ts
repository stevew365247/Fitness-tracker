import { describe, expect, it } from 'vitest';
import type { ExerciseSet, Habit, HabitLog, WeightEntry, Workout } from '../../db/schema';
import { habitStep, logKey, monthSummary } from '../stats';

const habit = (id: string, over: Partial<Habit> = {}): Habit => ({
  id, name: id, icon: 'dot', type: 'check', target: null, unit: null, step: null,
  order: 0, archived: false, createdAt: '2026-01-01T00:00:00.000Z', ...over,
});

describe('habitStep', () => {
  it('scales the increment to the goal', () => {
    expect(habitStep(habit('steps', { type: 'count', target: 8000 }))).toBe(1000);
    expect(habitStep(habit('cal', { type: 'count', target: 2000 }))).toBe(100);
    expect(habitStep(habit('pages', { type: 'count', target: 60 }))).toBe(10);
    expect(habitStep(habit('mins', { type: 'count', target: 30 }))).toBe(5);
    expect(habitStep(habit('water', { type: 'count', target: 8 }))).toBe(1);
  });

  it('honours an explicit step', () => {
    expect(habitStep(habit('x', { type: 'count', target: 8000, step: 500 }))).toBe(500);
  });
});

describe('monthSummary', () => {
  const workouts: Workout[] = [
    { id: 'w1', date: '2026-03-02', name: 'Push', durationMin: 40, createdAt: '' },
    { id: 'w2', date: '2026-03-20', name: 'Pull', durationMin: 40, createdAt: '' },
    { id: 'w3', date: '2026-02-03', name: 'Legs', durationMin: 40, createdAt: '' },
  ];
  const sets: ExerciseSet[] = [
    { id: 's1', workoutId: 'w1', exercise: 'Bench', order: 0, reps: 10, kg: 50 },
    { id: 's2', workoutId: 'w2', exercise: 'Row', order: 0, reps: 10, kg: 60 },
    { id: 's3', workoutId: 'w3', exercise: 'Squat', order: 0, reps: 10, kg: 70 },
  ];
  const weights: WeightEntry[] = [
    { id: 'a', date: '2026-03-01', kg: 90, createdAt: '' },
    { id: 'b', date: '2026-03-25', kg: 88, createdAt: '' },
  ];
  const habits = [habit('h1'), habit('h2')];
  const logs: HabitLog[] = [
    { id: logKey('h1', '2026-03-01'), habitId: 'h1', date: '2026-03-01', value: 1 },
    { id: logKey('h2', '2026-03-01'), habitId: 'h2', date: '2026-03-01', value: 1 },
    { id: logKey('h1', '2026-03-02'), habitId: 'h1', date: '2026-03-02', value: 1 },
  ];
  const data = { workouts, sets, weights, habits, habitLogs: logs };
  const now = new Date(2026, 2, 31);

  it('summarises a whole month', () => {
    const s = monthSummary(data, '2026-03-10', undefined, now);
    expect(s.workouts).toBe(2);
    expect(s.sets).toBe(2);
    expect(s.volumeKg).toBe(50 * 10 + 60 * 10);
    expect(s.weightChangeKg).toBe(-2);
  });

  it('limits to the first N days so months compare like for like', () => {
    const s = monthSummary(data, '2026-03-10', 5, now);
    expect(s.days).toBe(5);
    expect(s.workouts).toBe(1); // only 2 March falls inside
    expect(s.weightChangeKg).toBeNull(); // only one weight inside the span
    expect(s.habitCompletion).toBeCloseTo((1 + 0.5) / 5, 5);
  });

  it('counts only days that have actually happened', () => {
    const s = monthSummary(data, '2026-03-10', 31, new Date(2026, 2, 3));
    expect(s.days).toBe(3);
  });

  it('returns zeros for a month with nothing in it', () => {
    const s = monthSummary(data, '2026-01-10', undefined, now);
    expect(s.workouts).toBe(0);
    expect(s.volumeKg).toBe(0);
    expect(s.weightChangeKg).toBeNull();
    expect(s.habitCompletion).toBe(0);
  });

  it('ignores sets whose workout is in another month', () => {
    const s = monthSummary(data, '2026-02-10', undefined, now);
    expect(s.sets).toBe(1);
    expect(s.volumeKg).toBe(700);
  });
});
