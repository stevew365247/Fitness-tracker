import type { Units } from '../db/schema';

export const KG_PER_LB = 0.45359237;

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

/** Storage (kg) → the number shown in the user's chosen unit. */
export function toDisplay(kg: number, units: Units): number {
  return units === 'kg' ? kg : kgToLb(kg);
}

/** A number the user typed in their chosen unit → storage (kg). */
export function toKg(value: number, units: Units): number {
  return units === 'kg' ? value : lbToKg(value);
}

export function unitLabel(units: Units): string {
  return units === 'kg' ? 'kg' : 'lb';
}

/** '82.4' — one decimal place, the precision of a bathroom scale. */
export function formatWeight(kg: number, units: Units, decimals = 1): string {
  return toDisplay(kg, units).toFixed(decimals);
}

/** '−2.4' / '+1.1' / '0.0' — true minus sign, never a hyphen. */
export function formatDelta(kgDelta: number, units: Units, decimals = 1): string {
  const v = toDisplay(kgDelta, units);
  const rounded = Number(v.toFixed(decimals));
  if (rounded === 0) return (0).toFixed(decimals);
  return `${rounded > 0 ? '+' : '−'}${Math.abs(rounded).toFixed(decimals)}`;
}

/** '£1,284' / '£12.40' */
export function formatGBP(amount: number): string {
  const opts: Intl.NumberFormatOptions =
    amount >= 100 || Number.isInteger(amount)
      ? { maximumFractionDigits: 0 }
      : { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  return `£${amount.toLocaleString('en-GB', opts)}`;
}

export function formatCount(n: number): string {
  return n.toLocaleString('en-GB');
}
