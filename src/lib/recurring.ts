import type { Frequency, Recurring } from '@/store/types';
import { startOfDay } from './dates';

/** n-th occurrence after `start`; month/year steps clamp to the last day (31 Jan → 28 Feb). */
export function occurrence(start: Date, frequency: Frequency, n: number) {
  if (frequency === 'week') {
    const d = new Date(start);
    d.setDate(d.getDate() + 7 * n);
    return d;
  }
  const months = frequency === 'month' ? n : 12 * n;
  const y = start.getFullYear();
  const m = start.getMonth() + months;
  const last = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(start.getDate(), last));
}

/** All occurrences from the start up to and including `until` (capped for safety). */
export function occurrencesUntil(r: Recurring, until: Date, cap = 500) {
  const start = startOfDay(new Date(r.start));
  const end = startOfDay(until);
  const out: Date[] = [];
  for (let n = 0; n < cap; n++) {
    const d = occurrence(start, r.frequency, n);
    if (d > end) break;
    out.push(d);
  }
  return out;
}

/** Next occurrence on or after `from` (today by default). */
export function nextOccurrence(r: Recurring, from = new Date()) {
  const start = startOfDay(new Date(r.start));
  const day = startOfDay(from);
  for (let n = 0; n < 5000; n++) {
    const d = occurrence(start, r.frequency, n);
    if (d >= day) return d;
  }
  return start;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const dateStamp = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;

/** Deterministic id so two devices generating the same charge produce one record. */
export const recurringTxId = (r: Recurring, d: Date) => `rec_${r.id}_${dateStamp(d)}`;

export const frequencyLabel: Record<Frequency, string> = {
  week: 'каждую неделю',
  month: 'каждый месяц',
  year: 'каждый год',
};

/** Average monthly cost, for the subscriptions summary. */
export function monthlyCost(r: Recurring) {
  if (r.frequency === 'week') return (r.amount * 52) / 12;
  if (r.frequency === 'year') return r.amount / 12;
  return r.amount;
}
