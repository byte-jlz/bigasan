const pesoFmt = new Intl.NumberFormat('en-PH', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** ₱1,234.50 */
export function peso(n: number): string {
  const sign = n < 0 ? '−' : '';
  return `${sign}₱${pesoFmt.format(Math.abs(n))}`;
}

/** ₱1,235 (no decimals) for compact labels */
export function pesoShort(n: number): string {
  return `₱${Math.round(n).toLocaleString('en-PH')}`;
}

export function kg(n: number): string {
  const v = Math.round(n * 100) / 100;
  return `${v.toLocaleString('en-PH')} kg`;
}

/** Parse "1,250.50" → 1250.5. Returns NaN when empty or invalid. */
export function parseAmount(text: string): number {
  const clean = text.replace(/[^0-9.]/g, '');
  if (!clean) return NaN;
  return Number(clean);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function isSameDay(a: Date, b: Date): boolean {
  return startOfDay(a).getTime() === startOfDay(b).getTime();
}

/** "Nov 29" */
export function shortDate(d: Date): string {
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** "Sat, Dec 5" */
export function dayDate(d: Date): string {
  return `${DAYS[d.getDay()]}, ${shortDate(d)}`;
}

/** "Sunday, Nov 29" */
export function longDay(d: Date): string {
  const full = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return `${full[d.getDay()]}, ${shortDate(d)}`;
}

export function timeLabel(h: number, m: number): string {
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** "Today, 8:12 AM" / "Yesterday" / "Nov 22" */
export function relativeDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (isSameDay(d, now)) return `Today, ${timeLabel(d.getHours(), d.getMinutes())}`;
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (isSameDay(d, y)) return 'Yesterday';
  if (d.getFullYear() !== now.getFullYear()) return `${shortDate(d)}, ${d.getFullYear()}`;
  return shortDate(d);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function addDays(d: Date, days: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + days);
  return x;
}
