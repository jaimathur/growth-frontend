const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

const inrPaise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

/** Rounded to whole rupees, for totals and charts. */
export const money = (value: number) => inr.format(value);
/** For single entries: shows paise when there are any. */
export const moneyExact = (value: number) => (Number.isInteger(value) ? inr : inrPaise).format(value);

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]!.toUpperCase()).join('') || '?';
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD (toISOString would give the UTC date). */
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const isoMonth = (d: Date) => isoDate(d).slice(0, 7);

export const longMonth = (d: Date) => d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
export const dayLabel = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
export const monthLabel = (month: string) =>
  new Date(`${month}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short' });

export function greeting(hour: number) {
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}
