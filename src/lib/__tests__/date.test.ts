import { describe, expect, it } from 'vitest';
import {
  addDays, addMonths, daysBetween, dateKey, dowInitial, elapsedSince,
  formatRelativeDay, monthKeys, parseKey, startOfWeek, weekKeys,
} from '../date';

describe('day keys', () => {
  it('formats and parses round-trip', () => {
    expect(dateKey(new Date(2026, 2, 9, 23, 30))).toBe('2026-03-09');
    expect(dateKey(parseKey('2026-03-09'))).toBe('2026-03-09');
  });

  it('survives the BST spring-forward (29 Mar 2026, clocks go forward 1h)', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
  });

  it('survives the GMT autumn fall-back (25 Oct 2026, clocks go back 1h)', () => {
    expect(addDays('2026-10-24', 1)).toBe('2026-10-25');
    expect(addDays('2026-10-25', 1)).toBe('2026-10-26');
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2);
  });

  it('crosses month and year boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29'); // leap year
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('clamps month arithmetic to the last valid day', () => {
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
    expect(addMonths('2024-03-31', -1)).toBe('2024-02-29');
    expect(addMonths('2026-01-15', 12)).toBe('2027-01-15');
  });
});

describe('weeks', () => {
  it('starts weeks on Monday', () => {
    // 2026-03-11 is a Wednesday.
    expect(startOfWeek('2026-03-11')).toBe('2026-03-09');
    // A Sunday belongs to the week that began the previous Monday.
    expect(startOfWeek('2026-03-15')).toBe('2026-03-09');
    expect(startOfWeek('2026-03-16')).toBe('2026-03-16');
  });

  it('returns seven consecutive days Mon→Sun', () => {
    const w = weekKeys('2026-03-11');
    expect(w).toHaveLength(7);
    expect(w[0]).toBe('2026-03-09');
    expect(w[6]).toBe('2026-03-15');
    expect(w.map(dowInitial)).toEqual(['M', 'T', 'W', 'T', 'F', 'S', 'S']);
  });

  it('builds full months including leap February', () => {
    expect(monthKeys('2026-02-10')).toHaveLength(28);
    expect(monthKeys('2024-02-10')).toHaveLength(29);
    expect(monthKeys('2026-07-01')).toHaveLength(31);
  });
});

describe('relative days', () => {
  const now = new Date(2026, 5, 15, 9, 0);
  it('names today and yesterday', () => {
    expect(formatRelativeDay('2026-06-15', now)).toBe('Today');
    expect(formatRelativeDay('2026-06-14', now)).toBe('Yesterday');
    expect(formatRelativeDay('2026-06-12', now)).toBe('Fri 12 Jun');
  });
});

describe('elapsedSince', () => {
  it('breaks an interval into days, hours and minutes', () => {
    const from = new Date(2026, 0, 1, 0, 0, 0).toISOString();
    const now = new Date(2026, 0, 3, 5, 30, 20);
    const e = elapsedSince(from, now);
    expect(e.days).toBe(2);
    expect(e.hours).toBe(5);
    expect(e.minutes).toBe(30);
    expect(e.seconds).toBe(20);
  });

  it('never goes negative for a future date', () => {
    const future = new Date(Date.now() + 86_400_000).toISOString();
    expect(elapsedSince(future).totalMs).toBe(0);
  });
});
