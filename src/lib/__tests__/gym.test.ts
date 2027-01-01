import { describe, expect, it } from 'vitest';
import type { ExerciseSet, Workout } from '../../db/schema';
import {
  exerciseNames, exerciseSessions, lastPerformance, newRecordsIn,
  personalRecords, weeklyWorkoutCounts,
} from '../stats';

const workout = (id: string, date: string): Workout =>
  ({ id, date, name: 'Session', durationMin: 45, createdAt: `${date}T18:00:00.000Z` });

const set = (id: string, workoutId: string, exercise: string, order: number, reps: number, kg: number): ExerciseSet =>
  ({ id, workoutId, exercise, order, reps, kg });

const workouts = [
  workout('w1', '2026-03-02'),
  workout('w2', '2026-03-09'),
  workout('w3', '2026-03-16'),
];

const sets: ExerciseSet[] = [
  set('a', 'w1', 'Bench Press', 0, 8, 70),
  set('b', 'w1', 'Bench Press', 1, 8, 72.5),
  set('c', 'w2', 'Bench Press', 0, 8, 75),
  set('d', 'w2', 'Bench Press', 1, 6, 80),
  set('e', 'w2', 'Squat', 0, 5, 100),
  set('f', 'w3', 'Squat', 0, 5, 105),
];

describe('lastPerformance', () => {
  it('returns the most recent session for an exercise, in set order', () => {
    const last = lastPerformance('Bench Press', sets, workouts);
    expect(last?.date).toBe('2026-03-09');
    expect(last?.sets).toEqual([{ reps: 8, kg: 75 }, { reps: 6, kg: 80 }]);
  });

  it('ignores letter case', () => {
    expect(lastPerformance('bench press', sets, workouts)?.date).toBe('2026-03-09');
  });

  it('can exclude the workout being edited, so it does not prefill from itself', () => {
    const last = lastPerformance('Bench Press', sets, workouts, 'w2');
    expect(last?.date).toBe('2026-03-02');
  });

  it('returns null for an unknown or blank exercise', () => {
    expect(lastPerformance('Deadlift', sets, workouts)).toBeNull();
    expect(lastPerformance('  ', sets, workouts)).toBeNull();
  });

  it('ignores sets whose workout has been deleted', () => {
    const orphan = [...sets, set('x', 'gone', 'Bench Press', 0, 1, 200)];
    expect(lastPerformance('Bench Press', orphan, workouts)?.sets.at(-1)?.kg).toBe(80);
  });
});

describe('exerciseNames', () => {
  it('lists each exercise once, most recently trained first', () => {
    expect(exerciseNames(sets, workouts)).toEqual(['Squat', 'Bench Press']);
  });

  it('is empty when nothing has been logged', () => {
    expect(exerciseNames([], [])).toEqual([]);
  });
});

describe('exerciseSessions', () => {
  it('summarises each session newest first', () => {
    const s = exerciseSessions('Bench Press', sets, workouts);
    expect(s.map((x) => x.date)).toEqual(['2026-03-09', '2026-03-02']);
    expect(s[0].topKg).toBe(80);
    expect(s[0].volumeKg).toBe(75 * 8 + 80 * 6);
  });
});

describe('newRecordsIn', () => {
  const existing = personalRecords(sets, workouts);

  it('spots a heavier set as a new record', () => {
    expect(newRecordsIn([{ exercise: 'Bench Press', reps: 6, kg: 85 }], existing))
      .toEqual(['Bench Press']);
  });

  it('spots more reps at the same weight as a new record', () => {
    expect(newRecordsIn([{ exercise: 'Bench Press', reps: 8, kg: 80 }], existing))
      .toEqual(['Bench Press']);
  });

  it('does not claim a record for a lighter set', () => {
    expect(newRecordsIn([{ exercise: 'Bench Press', reps: 5, kg: 70 }], existing)).toEqual([]);
  });

  it('treats any first-ever set as a record', () => {
    expect(newRecordsIn([{ exercise: 'Pull Up', reps: 5, kg: 10 }], existing)).toEqual(['Pull Up']);
  });

  it('ignores sets with no weight or no reps', () => {
    expect(newRecordsIn(
      [{ exercise: 'Plank', reps: 0, kg: 0 }, { exercise: 'Row', reps: 5, kg: 0 }],
      existing,
    )).toEqual([]);
  });

  it('reports an exercise once even when several sets beat the record', () => {
    expect(newRecordsIn(
      [{ exercise: 'Bench Press', reps: 6, kg: 85 }, { exercise: 'Bench Press', reps: 6, kg: 90 }],
      existing,
    )).toEqual(['Bench Press']);
  });
});

describe('weeklyWorkoutCounts', () => {
  it('counts Monday-start weeks, oldest first, including empty weeks', () => {
    // Wednesday 18 March 2026.
    const counts = weeklyWorkoutCounts(workouts, 4, new Date(2026, 2, 18));
    expect(counts).toHaveLength(4);
    expect(counts.map((c) => c.count)).toEqual([0, 1, 1, 1]);
    expect(counts.at(-1)?.weekStart).toBe('2026-03-16');
  });
});
