import type { Transaction } from '@/store';
import { monthShort, startOfDay } from './dates';

export type Period = 'day' | 'week' | 'month' | 'year';

export const periodOptions: { key: Period; label: string }[] = [
  { key: 'day', label: 'День' },
  { key: 'week', label: 'Неделя' },
  { key: 'month', label: 'Месяц' },
  { key: 'year', label: 'Год' },
];

const WEEKDAYS_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

/** Start of the current period: today, this week (Mon), this month, this year. */
export function periodStart(period: Period, now = new Date()) {
  const d = startOfDay(now);
  if (period === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  if (period === 'month') d.setDate(1);
  if (period === 'year') d.setMonth(0, 1);
  return d;
}

export const inPeriod = (t: Transaction, period: Period, now = new Date()) =>
  new Date(t.date) >= periodStart(period, now);

export type Bucket = { label: string; from: Date; to: Date; income: number; expense: number };

/**
 * Chart buckets for the analysis screen:
 * day → last 7 days, week → last 6 weeks, month → last 6 months, year → last 4 years.
 */
export function buckets(transactions: Transaction[], period: Period, now = new Date()): Bucket[] {
  const out: Bucket[] = [];
  const today = startOfDay(now);
  const n = period === 'year' ? 4 : period === 'day' ? 7 : 6;
  for (let i = n - 1; i >= 0; i--) {
    let from: Date;
    let to: Date;
    let label: string;
    if (period === 'day') {
      from = new Date(today);
      from.setDate(from.getDate() - i);
      to = new Date(from);
      to.setDate(to.getDate() + 1);
      label = WEEKDAYS_SHORT[from.getDay()];
    } else if (period === 'week') {
      from = periodStart('week', today);
      from.setDate(from.getDate() - 7 * i);
      to = new Date(from);
      to.setDate(to.getDate() + 7);
      label = `${from.getDate()} ${monthShort(from)}`;
    } else if (period === 'month') {
      from = new Date(today.getFullYear(), today.getMonth() - i, 1);
      to = new Date(today.getFullYear(), today.getMonth() - i + 1, 1);
      label = monthShort(from);
    } else {
      from = new Date(today.getFullYear() - i, 0, 1);
      to = new Date(today.getFullYear() - i + 1, 0, 1);
      label = String(from.getFullYear());
    }
    out.push({ label, from, to, income: 0, expense: 0 });
  }
  const first = out[0].from;
  for (const t of transactions) {
    const d = new Date(t.date);
    if (d < first) continue;
    const b = out.find((x) => d >= x.from && d < x.to);
    if (!b) continue;
    if (t.type === 'income') b.income += t.amount;
    else b.expense += t.amount;
  }
  return out;
}

export const rangeLabel: Record<Period, string> = {
  day: 'за 7 дней',
  week: 'за 6 недель',
  month: 'за 6 месяцев',
  year: 'за 4 года',
};
