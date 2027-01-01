// Pure geometry helpers for the charts. Kept out of the component so the
// maths can be unit-tested without rendering.

/**
 * Round tick values to a human-friendly interval, choosing the step whose tick
 * count lands closest to the target. Picking the first step at or above the raw
 * interval (the textbook rule) tends to overshoot and leave a single gridline.
 */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [];
  if (min === max) return [min];
  const span = max - min;
  const mag = 10 ** Math.floor(Math.log10(span / count));
  const candidates = [0.5, 1, 2, 2.5, 5, 10, 20].map((m) => m * mag).filter((s) => s > 0);

  let best: number[] = [];
  let bestScore = Infinity;
  for (const step of candidates) {
    const ticks: number[] = [];
    const first = Math.ceil(min / step) * step;
    for (let v = first; v <= max + step * 1e-6 && ticks.length < 12; v += step) {
      ticks.push(Math.round(v * 1000) / 1000);
    }
    if (ticks.length < 2) continue;
    const score = Math.abs(ticks.length - count);
    if (score < bestScore) {
      bestScore = score;
      best = ticks;
    }
  }
  return best;
}

/**
 * Monotone cubic interpolation: smooth, but mathematically unable to overshoot
 * between points, so the curve never implies a weight that was never recorded.
 */
export function monotonePath(pts: { x: number; y: number }[]): string {
  const n = pts.length;
  if (n === 0) return '';
  if (n === 1) return `M ${pts[0].x} ${pts[0].y}`;
  if (n === 2) return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`;

  const dx: number[] = [];
  const dy: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1].x - pts[i].x;
    dy[i] = pts[i + 1].y - pts[i].y;
    slope[i] = dx[i] === 0 ? 0 : dy[i] / dx[i];
  }

  const m: number[] = [slope[0]];
  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      m[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]);
    }
  }
  m[n - 1] = slope[n - 2];

  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const c1x = pts[i].x + dx[i] / 3;
    const c1y = pts[i].y + (m[i] * dx[i]) / 3;
    const c2x = pts[i + 1].x - dx[i] / 3;
    const c2y = pts[i + 1].y - (m[i + 1] * dx[i]) / 3;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${pts[i + 1].x} ${pts[i + 1].y}`;
  }
  return d;
}

