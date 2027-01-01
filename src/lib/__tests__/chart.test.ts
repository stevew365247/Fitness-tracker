import { describe, expect, it } from 'vitest';
import { monotonePath, niceTicks } from '../chart';

describe('niceTicks', () => {
  it('produces several gridlines for a typical weight range', () => {
    // The range that previously collapsed to a single gridline.
    const ticks = niceTicks(80.6, 96.5, 4);
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    expect(ticks.every((t) => t >= 80.6 && t <= 96.5)).toBe(true);
  });

  it('chooses round numbers', () => {
    expect(niceTicks(0, 100, 4)).toEqual([0, 25, 50, 75, 100]);
    expect(niceTicks(85, 95, 3)).toContain(90);
  });

  it('handles degenerate ranges', () => {
    expect(niceTicks(80, 80)).toEqual([80]);
    expect(niceTicks(NaN, 10)).toEqual([]);
  });

  it('stays inside the domain', () => {
    for (const [lo, hi] of [[1.2, 3.8], [0.01, 0.09], [1200, 9800]]) {
      const ticks = niceTicks(lo, hi, 4);
      expect(ticks.every((t) => t >= lo - 1e-9 && t <= hi + 1e-9)).toBe(true);
    }
  });
});

describe('monotonePath', () => {
  const sample = (d: string) =>
    [...d.matchAll(/C ([\d.-]+) ([\d.-]+), ([\d.-]+) ([\d.-]+), ([\d.-]+) ([\d.-]+)/g)];

  it('handles empty, single and paired points', () => {
    expect(monotonePath([])).toBe('');
    expect(monotonePath([{ x: 1, y: 2 }])).toBe('M 1 2');
    expect(monotonePath([{ x: 0, y: 0 }, { x: 10, y: 5 }])).toBe('M 0 0 L 10 5');
  });

  it('never overshoots beyond the data — a curve cannot imply a weight never recorded', () => {
    const pts = [
      { x: 0, y: 100 }, { x: 10, y: 100 }, { x: 20, y: 40 },
      { x: 30, y: 40 }, { x: 40, y: 90 },
    ];
    const d = monotonePath(pts);
    const minY = Math.min(...pts.map((p) => p.y));
    const maxY = Math.max(...pts.map((p) => p.y));
    for (const m of sample(d)) {
      for (const c of [Number(m[2]), Number(m[4])]) {
        expect(c).toBeGreaterThanOrEqual(minY - 1e-9);
        expect(c).toBeLessThanOrEqual(maxY + 1e-9);
      }
    }
  });

  it('flattens at a local extreme instead of bulging past it', () => {
    // A dip surrounded by equal values must not curve below the dip.
    const pts = [{ x: 0, y: 10 }, { x: 1, y: 0 }, { x: 2, y: 10 }];
    const d = monotonePath(pts);
    const ys = sample(d).flatMap((m) => [Number(m[2]), Number(m[4])]);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(10);
  });
});
