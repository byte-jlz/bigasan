import type { TxnRow } from './model';
import { addDays, shortDate, startOfDay } from './format';

export type Period = 'today' | 'week' | 'month' | 'custom';

export type Range = { from: Date; to: Date }; // both are whole days, inclusive

/** Today, this week (Monday–today), this month (1st–today), or the chosen custom days. */
export function rangeFor(period: Period, now: Date, custom: Range): Range {
  const today = startOfDay(now);
  if (period === 'today') return { from: today, to: today };
  if (period === 'week') {
    const back = (today.getDay() + 6) % 7; // Monday = 0
    return { from: addDays(today, -back), to: today };
  }
  if (period === 'month') return { from: new Date(today.getFullYear(), today.getMonth(), 1), to: today };
  const a = startOfDay(custom.from);
  const b = startOfDay(custom.to);
  return a <= b ? { from: a, to: b } : { from: b, to: a };
}

export function dayCount(r: Range): number {
  return Math.round((r.to.getTime() - r.from.getTime()) / 86_400_000) + 1;
}

export function rangeLabel(period: Period, r: Range): string {
  const span = `${shortDate(r.from)} – ${shortDate(r.to)}`;
  if (period === 'today') return `Today, ${shortDate(r.to)}`;
  if (period === 'week') return `This week, ${span}`;
  if (period === 'month') return `This month, ${span}`;
  const n = dayCount(r);
  return n === 1 ? shortDate(r.from) : `${span} (${n} days)`;
}

export type Bar = { label: string; value: number };

export type Report = {
  total: number; // all rice sales (cash + utang)
  cash: number; // rice paid for on the spot
  utang: number; // rice taken on credit
  paidBack: number; // utang payments received
  collected: number; // cash + paidBack = money that came in
  kilos: number;
  count: number;
  barTitle: string;
  bars: Bar[];
  byRice: { name: string; kilos: number; amount: number }[];
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Totals for the chosen days. Rice sales only; "old balance" entries copied from a notebook
 * aren't sales in this period, so they're left out (same as the Home screen).
 */
export function buildReport(txns: TxnRow[], period: Period, r: Range): Report {
  const start = r.from.getTime();
  const end = addDays(r.to, 1).getTime(); // up to the end of the last day
  const inRange = txns.filter((t) => {
    if (t.deleted) return false;
    const at = new Date(t.date).getTime();
    return at >= start && at < end;
  });
  const sales = inRange.filter((t) => t.kind === 'sale' && t.riceId);
  const payments = inRange.filter((t) => t.kind === 'payment');

  const cash = sales.filter((t) => t.paidWith === 'cash').reduce((s, t) => s + t.amount, 0);
  const utang = sales.filter((t) => t.paidWith === 'utang').reduce((s, t) => s + t.amount, 0);
  const paidBack = payments.reduce((s, t) => s + t.amount, 0);

  // By rice, biggest first
  const rice = new Map<string, { name: string; kilos: number; amount: number }>();
  for (const t of sales) {
    const key = t.riceId!;
    const e = rice.get(key) ?? { name: t.riceName ?? 'Rice', kilos: 0, amount: 0 };
    e.kilos += t.kg ?? 0;
    e.amount += t.amount;
    rice.set(key, e);
  }
  const byRice = [...rice.values()]
    .map((e) => ({ ...e, kilos: round2(e.kilos), amount: round2(e.amount) }))
    .sort((a, b) => b.amount - a.amount);

  // Chart: by 2 hours for one day, by day up to a month, by week up to ~4 months, else by month
  const days = dayCount(r);
  let barTitle: string;
  let bars: Bar[];
  if (days === 1) {
    barTitle = 'By time of day';
    const slots = [6, 8, 10, 12, 14, 16, 18, 20];
    bars = slots.map((h, i) => ({ label: h === 12 ? '12p' : h < 12 ? `${h}a` : `${h - 12}p`, value: 0, h0: h, h1: slots[i + 1] ?? 24 })) as (Bar & { h0: number; h1: number })[];
    for (const t of sales) {
      const h = new Date(t.date).getHours();
      const i = Math.max(0, slots.findIndex((s, k) => h >= s && h < (slots[k + 1] ?? 24)));
      bars[i].value += t.amount;
    }
  } else if (days <= 31 && period !== 'month') {
    barTitle = 'By day';
    bars = Array.from({ length: days }, (_, i) => {
      const d = addDays(r.from, i);
      return { label: days <= 7 ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] : String(d.getDate()), value: 0 };
    });
    for (const t of sales) {
      const i = Math.floor((startOfDay(new Date(t.date)).getTime() - start) / 86_400_000);
      if (bars[i]) bars[i].value += t.amount;
    }
  } else if (days <= 124) {
    barTitle = 'By week';
    const weekStart = (d: Date) => addDays(startOfDay(d), -((d.getDay() + 6) % 7));
    const first = weekStart(r.from);
    const n = Math.floor((weekStart(r.to).getTime() - first.getTime()) / (7 * 86_400_000)) + 1;
    bars = Array.from({ length: n }, (_, i) => ({ label: shortDate(addDays(first, i * 7)), value: 0 }));
    for (const t of sales) {
      const i = Math.floor((weekStart(new Date(t.date)).getTime() - first.getTime()) / (7 * 86_400_000));
      if (bars[i]) bars[i].value += t.amount;
    }
  } else {
    barTitle = 'By month';
    const months: Bar[] = [];
    const idx = new Map<string, number>();
    for (let d = new Date(r.from.getFullYear(), r.from.getMonth(), 1); d <= r.to; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      idx.set(`${d.getFullYear()}-${d.getMonth()}`, months.length);
      months.push({ label: d.toLocaleDateString('en-PH', { month: 'short' }), value: 0 });
    }
    for (const t of sales) {
      const d = new Date(t.date);
      const i = idx.get(`${d.getFullYear()}-${d.getMonth()}`);
      if (i !== undefined) months[i].value += t.amount;
    }
    bars = months;
  }

  return {
    total: round2(cash + utang),
    cash: round2(cash),
    utang: round2(utang),
    paidBack: round2(paidBack),
    collected: round2(cash + paidBack),
    kilos: round2(sales.reduce((s, t) => s + (t.kg ?? 0), 0)),
    count: sales.length,
    barTitle,
    bars: bars.map((b) => ({ label: b.label, value: round2(b.value) })),
    byRice,
  };
}
