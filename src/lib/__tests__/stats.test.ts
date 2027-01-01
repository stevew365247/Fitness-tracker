import { describe, expect, it } from 'vitest';
import type { ExerciseSet, Habit, HabitLog, QuitTracker, Settings, WeightEntry, Workout } from '../../db/schema';
import { defaultSettings } from '../../db/schema';
import {
  bestHabitStreak, completionRate, dayCompletion, gymConsistency, habitStreak,
  logIndex, logKey, nextMilestone, personalRecords, quitStats, totalVolumeKg,
  weightStats, workoutsInWeek,
} from '../stats';

const settings = (over: Partial<Settings> = {}): Settings => ({ ...defaultSettings(), ...over });

const w = (date: string, kg: number): WeightEntry =>
  ({ id: date, date, kg, createdAt: `${date}T08:00:00.000Z` });

describe('weightStats', () => {
  const entries = [w('2026-01-01', 95), w('2026-01-15', 92.5), w('2026-02-01', 90)];

  it('reports start, current, extremes and change', () => {
    const s = weightStats(entries, settings());
    expect(s.start?.kg).toBe(95);
    expect(s.current?.kg).toBe(90);
    expect(s.highest?.kg).toBe(95);
    expect(s.lowest?.kg).toBe(90);
    expect(s.changeKg).toBe(-5);
  });

  it('is order-independent', () => {
    const shuffled = [entries[2], entries[0], entries[1]];
    expect(weightStats(shuffled, settings()).start?.kg).toBe(95);
    expect(weightStats(shuffled, settings()).current?.kg).toBe(90);
  });

  it('tracks progress on a weight-LOSS journey', () => {
    const s = weightStats(entries, settings({ targetWeightKg: 85 }));
    expect(s.direction).toBe('loss');
    expect(s.progress).toBeCloseTo(0.5, 5); // 95 → 90 of 95 → 85
    expect(s.toTargetKg).toBe(-5);
  });

  it('tracks progress on a muscle-GAIN journey', () => {
    const gain = [w('2026-01-01', 70), w('2026-02-01', 74)];
    const s = weightStats(gain, settings({ targetWeightKg: 80 }));
    expect(s.direction).toBe('gain');
    expect(s.progress).toBeCloseTo(0.4, 5);
    expect(s.toTargetKg).toBe(6);
  });

  it('clamps progress past the target rather than exceeding 100%', () => {
    const s = weightStats([w('2026-01-01', 95), w('2026-02-01', 80)], settings({ targetWeightKg: 85 }));
    expect(s.progress).toBe(1);
  });

  it('handles empty and single-entry histories', () => {
    const empty = weightStats([], settings({ targetWeightKg: 85 }));
    expect(empty.current).toBeNull();
    expect(empty.changeKg).toBe(0);
    expect(empty.progress).toBeNull();
    const one = weightStats([w('2026-01-01', 95)], settings());
    expect(one.changeKg).toBe(0);
    expect(one.weeklyRateKg).toBeNull();
  });

  it('computes a trailing weekly rate', () => {
    const s = weightStats([w('2026-02-01', 90), w('2026-02-15', 88)], settings());
    expect(s.weeklyRateKg).toBeCloseTo(-1, 5); // 2kg over 14 days
  });
});

describe('quitStats', () => {
  const tracker = (over: Partial<QuitTracker> = {}): QuitTracker => ({
    id: 'smoking', enabled: true,
    quitAt: new Date(2026, 0, 1, 12, 0, 0).toISOString(),
    costPerDay: 15, cigsPerDay: 20, history: [],
    createdAt: '2026-01-01T12:00:00.000Z', ...over,
  });

  it('counts days and computes savings', () => {
    const now = new Date(2026, 0, 11, 12, 0, 0);
    const s = quitStats(tracker(), now);
    expect(s.days).toBe(10);
    expect(s.moneySaved).toBeCloseTo(150, 5);
    expect(s.cigsAvoided).toBe(200);
  });

  it('omits calculators that are not configured', () => {
    const s = quitStats(tracker({ costPerDay: null, cigsPerDay: null }), new Date(2026, 0, 11, 12));
    expect(s.moneySaved).toBeNull();
    expect(s.cigsAvoided).toBeNull();
  });

  it('remembers the best streak across a relapse', () => {
    const s = quitStats(
      tracker({
        quitAt: new Date(2026, 5, 1).toISOString(),
        history: [{ from: new Date(2026, 0, 1).toISOString(), to: new Date(2026, 3, 1).toISOString() }],
      }),
      new Date(2026, 5, 11),
    );
    expect(s.days).toBe(10);
    expect(s.bestDays).toBe(90); // Jan 1 → Apr 1
    expect(s.relapses).toBe(1);
  });

  it('picks the next milestone', () => {
    expect(nextMilestone(0)?.target).toBe(1);
    expect(nextMilestone(10)?.target).toBe(14);
    expect(nextMilestone(364)?.target).toBe(365);
    expect(nextMilestone(400)).toBeNull();
  });
});

describe('workouts', () => {
  const workout = (id: string, date: string): Workout =>
    ({ id, date, name: 'Push', durationMin: 45, createdAt: `${date}T18:00:00.000Z` });

  it('counts workouts in the Monday-start week', () => {
    const list = [workout('a', '2026-03-09'), workout('b', '2026-03-15'), workout('c', '2026-03-16')];
    expect(workoutsInWeek(list, '2026-03-11').map((x) => x.id)).toEqual(['a', 'b']);
  });

  it('measures consistency against the weekly goal', () => {
    const now = new Date(2026, 2, 11); // Wed 11 Mar 2026
    const list = ['2026-03-09', '2026-03-10', '2026-03-02', '2026-03-03'].map((d, i) => workout(String(i), d));
    const c = gymConsistency(list, 4, now);
    expect(c.weeks).toEqual([0, 0, 2, 2]);
    expect(c.perWeek).toBe(1);
    expect(c.ratio).toBe(0.25);
  });

  it('finds the best set per exercise by estimated 1RM', () => {
    const workouts = [workout('w1', '2026-01-01'), workout('w2', '2026-02-01')];
    const sets: ExerciseSet[] = [
      { id: '1', workoutId: 'w1', exercise: 'Bench Press', order: 0, reps: 5, kg: 80 },
      { id: '2', workoutId: 'w2', exercise: 'bench press', order: 0, reps: 3, kg: 90 },
      { id: '3', workoutId: 'w2', exercise: 'Squat', order: 1, reps: 5, kg: 100 },
      { id: '4', workoutId: 'w2', exercise: 'Squat', order: 2, reps: 0, kg: 140 },
    ];
    const prs = personalRecords(sets, workouts);
    expect(prs).toHaveLength(2); // case-insensitive merge; zero-rep set ignored
    const bench = prs.find((p) => p.exercise.toLowerCase() === 'bench press')!;
    expect(bench.kg).toBe(90);
    expect(totalVolumeKg(sets)).toBe(80 * 5 + 90 * 3 + 100 * 5);
  });
});

describe('habits', () => {
  const habit = (id: string, over: Partial<Habit> = {}): Habit => ({
    id, name: id, icon: 'dot', type: 'check', target: null, unit: null,
    order: 0, archived: false, createdAt: '2026-01-01T00:00:00.000Z', ...over,
  });
  const log = (habitId: string, date: string, value = 1): HabitLog =>
    ({ id: logKey(habitId, date), habitId, date, value });

  it('counts a count-habit as done only at its target', () => {
    const water = habit('water', { type: 'count', target: 8, unit: 'glasses' });
    const logs = logIndex([log('water', '2026-03-10', 7), log('water', '2026-03-11', 8)]);
    expect(dayCompletion([water], logs, '2026-03-10')).toBe(0);
    expect(dayCompletion([water], logs, '2026-03-11')).toBe(1);
  });

  it('ignores archived habits and habits created later', () => {
    const habits = [habit('a'), habit('b', { archived: true }), habit('c', { createdAt: '2026-06-01T00:00:00.000Z' })];
    const logs = logIndex([log('a', '2026-03-10')]);
    expect(dayCompletion(habits, logs, '2026-03-10')).toBe(1);
  });

  it('counts a streak back from today', () => {
    const h = habit('gym');
    const now = new Date(2026, 2, 12);
    const logs = logIndex(['2026-03-10', '2026-03-11', '2026-03-12'].map((d) => log('gym', d)));
    expect(habitStreak(h, logs, now)).toBe(3);
  });

  it('does not break the streak just because today is not ticked yet', () => {
    const h = habit('gym');
    const now = new Date(2026, 2, 12);
    const logs = logIndex(['2026-03-10', '2026-03-11'].map((d) => log('gym', d)));
    expect(habitStreak(h, logs, now)).toBe(2);
  });

  it('breaks the streak after a missed day', () => {
    const h = habit('gym');
    const now = new Date(2026, 2, 12);
    const logs = logIndex(['2026-03-08', '2026-03-09', '2026-03-11'].map((d) => log('gym', d)));
    expect(habitStreak(h, logs, now)).toBe(1);
  });

  it('finds the best historical streak', () => {
    const h = habit('read');
    const logs = ['2026-01-01', '2026-01-02', '2026-01-03', '2026-02-01', '2026-02-02']
      .map((d) => log('read', d));
    expect(bestHabitStreak(h, logs)).toBe(3);
  });

  it('averages completion across a range', () => {
    const habits = [habit('a'), habit('b')];
    const logs = [log('a', '2026-03-10'), log('b', '2026-03-10'), log('a', '2026-03-11')];
    expect(completionRate(habits, logs, '2026-03-10', '2026-03-11')).toBe(0.75);
  });
});
