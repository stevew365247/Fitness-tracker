import { describe, expect, it } from 'vitest';
import { formatDelta, formatGBP, formatWeight, kgToLb, lbToKg, toDisplay, toKg } from '../units';

describe('weight conversion', () => {
  it('converts using the exact international pound', () => {
    expect(kgToLb(100)).toBeCloseTo(220.462, 3);
    expect(lbToKg(220.462)).toBeCloseTo(100, 3);
  });

  it('round-trips without drift', () => {
    for (const kg of [45, 82.4, 99.95, 120.5]) {
      expect(toKg(toDisplay(kg, 'lb'), 'lb')).toBeCloseTo(kg, 10);
      expect(toKg(toDisplay(kg, 'kg'), 'kg')).toBe(kg);
    }
  });

  it('formats to one decimal in the chosen unit', () => {
    expect(formatWeight(82.44, 'kg')).toBe('82.4');
    expect(formatWeight(82.44, 'lb')).toBe('181.7');
  });
});

describe('delta formatting', () => {
  it('uses a true minus sign and an explicit plus', () => {
    expect(formatDelta(-2.4, 'kg')).toBe('−2.4');
    expect(formatDelta(1.1, 'kg')).toBe('+1.1');
  });
  it('shows no sign at zero', () => {
    expect(formatDelta(0, 'kg')).toBe('0.0');
    expect(formatDelta(0.04, 'kg')).toBe('0.0');
  });
});

describe('currency', () => {
  it('formats pounds the UK way', () => {
    expect(formatGBP(1284)).toBe('£1,284');
    expect(formatGBP(12.4)).toBe('£12.40');
    expect(formatGBP(0)).toBe('£0');
  });
});
